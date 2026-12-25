-- WS-20 repository synchronization (WS-T-20, WS-T-20-01..05, WS-T-OPS-01; WS-T-SEC-01, WS-T-02-01..04): table
-- privileges and owner-only RLS, one receipt per delivery id, immutable snapshots, a current pointer that only moves
-- forward (atomic under a row lock and an advisory lock), force-push reconciliation into a new epoch, and idempotent
-- attempts. Nothing here receives a webhook or holds a secret: the functions only record and guard state.
-- 20261215090000_workspace_repository_sync.sql.
begin;
\ir _helpers.psql
select plan(83);
grant workspace_executor to postgres with set true;

-- Typed rejection code of one call, as in workspace_execution_control.sql.
create function tap.ws_call(p_sub uuid, p_sql text) returns text language plpgsql as $$
declare v text;
begin
  perform set_config('request.jwt.claim.sub', coalesce(p_sub::text, ''), true);
  set local role authenticated;
  begin
    execute p_sql;
    v := 'ok';
  exception when others then
    v := case when sqlstate in ('22023', '42501') then sqlstate || ':' || sqlerrm else sqlstate end;
  end;
  reset role;
  return v;
end $$;
create function tap.ws_value(p_sub uuid, p_sql text) returns jsonb language sql as $$
  select tap.as_role('authenticated', p_sub, p_sql)
$$;

select ok((select bool_and(relrowsecurity) from pg_class
             where oid in ('workspace_private.repository_receipt'::regclass, 'workspace_private.repository_snapshot'::regclass,
                           'workspace_private.repository_pointer'::regclass, 'workspace_private.repository_reconciliation'::regclass,
                           'workspace_private.repository_attempt'::regclass)),
  'WS-T-SEC-01 every synchronization table has row-level security enabled');
select is_empty(
  $$ select r.rolname || ' ' || t.relname || ' ' || v.p
     from (values ('anon'), ('authenticated'), ('service_role')) r(rolname)
     cross join (values ('repository_receipt'), ('repository_snapshot'), ('repository_pointer'),
                        ('repository_reconciliation'), ('repository_attempt')) t(relname)
     cross join (values ('SELECT'), ('INSERT'), ('UPDATE'), ('DELETE')) v(p)
     where has_table_privilege(r.rolname, 'workspace_private.' || t.relname, v.p)
        or (v.p <> 'DELETE' and has_any_column_privilege(r.rolname, 'workspace_private.' || t.relname, v.p)) $$,
  'WS-T-SEC-01 API roles hold no privilege on any synchronization table');
select is_empty(
  $$ select t.relname || ' ' || v.p
     from (values ('repository_receipt'), ('repository_snapshot'), ('repository_pointer'),
                  ('repository_reconciliation'), ('repository_attempt')) t(relname)
     cross join (values ('DELETE'), ('TRUNCATE')) v(p)
     where has_table_privilege('workspace_executor', 'workspace_private.' || t.relname, v.p) $$,
  'WS-T-SEC-01 the executor deletes or truncates no synchronization row');
select is_empty(
  $$ select t.relname from (values ('repository_receipt'), ('repository_snapshot'),
                                   ('repository_reconciliation'), ('repository_attempt')) t(relname)
     where has_table_privilege('workspace_executor', 'workspace_private.' || t.relname, 'UPDATE')
        or has_any_column_privilege('workspace_executor', 'workspace_private.' || t.relname, 'UPDATE') $$,
  'WS-T-20-03 the executor can update no snapshot, receipt, attempt or reconciliation: only the pointer moves');
select is_empty(
  $$ select c.relname from pg_class c
     where c.oid in ('workspace_private.repository_receipt'::regclass, 'workspace_private.repository_snapshot'::regclass,
                     'workspace_private.repository_pointer'::regclass, 'workspace_private.repository_reconciliation'::regclass,
                     'workspace_private.repository_attempt'::regclass)
       and ((select count(*) from pg_policy p where p.polrelid = c.oid) <> 1
         or not exists (select from pg_policy p where p.polrelid = c.oid
              and pg_get_expr(p.polqual, p.polrelid) like '(owner_subject = ( SELECT workspace_private.planning_actor()%'
              and pg_get_expr(p.polwithcheck, p.polrelid) like '(owner_subject = ( SELECT workspace_private.planning_actor()%')) $$,
  'WS-T-SEC-01 the only policy on each table admits the calling subject''s rows');
select is_empty(
  $$ select table_name || '.' || column_name from information_schema.columns
     where table_schema = 'workspace_private' and table_name like 'repository\_%'
       and column_name ~* '(secret|token|signature|password|key)' $$,
  'WS-T-20-01 no synchronization table has a column for a secret, token or signature');
select is_empty(
  $$ select r.rolname || ' ' || f from (values ('anon'), ('service_role')) r(rolname)
     cross join (values ('public.workspace_record_repository_delivery(smallint,text,jsonb)'),
                        ('public.workspace_record_repository_snapshot(smallint,text,text,text,jsonb)'),
                        ('public.workspace_advance_repository_pointer(smallint,text,bigint,text)'),
                        ('public.workspace_reconcile_repository_pointer(smallint,text,bigint)'),
                        ('public.workspace_record_repository_attempt(smallint,uuid,text,text,text)')) s(f)
     where has_function_privilege(r.rolname, f, 'EXECUTE') $$,
  'WS-T-02-01 the synchronization RPCs are not executable by anonymous or service roles');
select is_empty(
  $$ select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.proname like 'workspace\_%repository\_%'
       and (not p.prosecdef or p.proconfig is null or not ('search_path=""' = any (p.proconfig))
            or p.prosrc !~ 'begin\s+perform workspace_private\.require_owner\(\);') $$,
  'WS-T-02-01 each synchronization RPC is security definer with a fixed search_path and runs the owner guard first');
select is_empty(
  $$ select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname in ('public', 'workspace_private') and p.proname like '%repository%'
       and (p.prosrc ~* '(pg_net|http_|net\.|dblink|copy\s+.*program|current_setting\s*\(\s*''app\.)') $$,
  'WS-T-20-01 no synchronization function calls the network, an extension or an application secret setting');
select ok(
  (select prosrc ~ 'pg_advisory_xact_lock' and prosrc ~ 'for update' from pg_proc
     where oid = 'public.workspace_advance_repository_pointer(smallint,text,bigint,text)'::regprocedure),
  'WS-T-20-03 the pointer move takes the advisory lock and a row lock, so two moves cannot interleave');

-- Fixture: one bound owner and one unrelated account.
select tap.new_account('5d7c2b1e-0000-4000-8000-0000000000e1', 'ws-sync-owner@example.test');
select tap.new_account('5d7c2b1e-0000-4000-8000-0000000000e2', 'ws-sync-other@example.test');
insert into workspace_private.owner_binding (subject) values ('5d7c2b1e-0000-4000-8000-0000000000e1');

\set owner '''5d7c2b1e-0000-4000-8000-0000000000e1'''
\set other '''5d7c2b1e-0000-4000-8000-0000000000e2'''
\set deliver 'select public.workspace_record_repository_delivery(1::smallint, '
\set snap 'select public.workspace_record_repository_snapshot(1::smallint, '
\set adv 'select public.workspace_advance_repository_pointer(1::smallint, '
\set recon 'select public.workspace_reconcile_repository_pointer(1::smallint, '
\set att 'select public.workspace_record_repository_attempt(1::smallint, '
\set s1 '''0000000000000000000000000000000000000001'''
\set s2 '''0000000000000000000000000000000000000002'''
\set s3 '''0000000000000000000000000000000000000003'''
\set s9 '''0000000000000000000000000000000000000009'''
\set repo '''example-org/example-repo'''
\set dig1 '''aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'''
\set dig2 '''bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb'''
\set proj '''{"items":[{"id":"WS-01","title":"One","status":"done","phase":"p1"}]}'''
\set projprivate '''{"items":[{"id":"WS-01","title":"One","note":"private note"}]}'''
\set r1 '''{"repository":"example-org/example-repo","sha":"0000000000000000000000000000000000000001","bodyDigest":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"}'''
\set r1sha2 '''{"repository":"example-org/example-repo","sha":"0000000000000000000000000000000000000002","bodyDigest":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"}'''
\set rzero '''{"repository":"example-org/example-repo","sha":"0000000000000000000000000000000000000000","bodyDigest":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"}'''
\set projdup '''{"items":[{"id":"WS-01","title":"One"},{"id":"WS-01","title":"Two"}]}'''
\set projlong '''{"items":[{"id":"WS-01","title":"xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"}]}'''
\set s4 '''0000000000000000000000000000000000000004'''
\set r1b '''{"repository":"example-org/example-repo","sha":"0000000000000000000000000000000000000001","bodyDigest":"bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb"}'''
\set rextra '''{"repository":"example-org/example-repo","sha":"0000000000000000000000000000000000000001","bodyDigest":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","signature":"x"}'''
\set at1 '''00000000-0000-4000-8000-0000000000c1'''

select is(tap.ws_call(null, :'deliver' || '''d-1'', ' || :'r1' || '::jsonb)'), '42501:Workspace access denied',
  'WS-T-02-01 an anonymous caller cannot record a delivery');
select is(tap.ws_call(:other, :'deliver' || '''d-1'', ' || :'r1' || '::jsonb)'), '42501:Workspace access denied',
  'WS-T-02-02 a stranger cannot record a delivery');
select is(tap.ws_call(:other, :'snap' || :'s1' || ', ' || :'repo' || ', ' || :'dig1' || ', ' || :'proj' || '::jsonb)'),
  '42501:Workspace access denied', 'WS-T-02-02 a stranger cannot store a snapshot');
select is(tap.ws_call(:other, :'adv' || :'s1' || ', 1, ''descendant'')'), '42501:Workspace access denied',
  'WS-T-02-02 a stranger cannot move the pointer');
select is(tap.ws_call(:other, :'recon' || :'s1' || ', 1)'), '42501:Workspace access denied',
  'WS-T-02-02 a stranger cannot reconcile the pointer');
select is(tap.ws_call(null, :'att' || :'at1' || ', ''repair'', ''stale'', ' || :'s1' || ')'), '42501:Workspace access denied',
  'WS-T-02-01 an anonymous caller cannot record an attempt');
select is((select count(*)::int from workspace_private.repository_receipt)
        + (select count(*)::int from workspace_private.repository_snapshot)
        + (select count(*)::int from workspace_private.repository_pointer)
        + (select count(*)::int from workspace_private.repository_attempt), 0,
  'WS-T-02-02 denied calls leave no row');

-- WS-T-20-02: one receipt per delivery id.
select is(tap.ws_call(:owner, :'deliver' || '''d-1'', ' || :'rextra' || '::jsonb)'), '22023:invalid_delivery',
  'WS-T-20-01 a receipt with a signature field or any unknown field is rejected');
select is(tap.ws_call(:owner, :'deliver' || ''' d-1'', ' || :'r1' || '::jsonb)'), '22023:invalid_request',
  'WS-T-20-02 a delivery id with surrounding space is rejected');
select is(tap.ws_call(:owner, :'deliver' || '''d-1'', ' || :'r1' || '::jsonb)'), 'ok',
  'WS-T-20-02 the owner records a verified delivery');
select is(tap.ws_value(:owner, :'deliver' || '''d-1'', ' || :'r1' || '::jsonb)')->'value'->>'replayed', 'true',
  'WS-T-20-02 the same delivery again is a replay');
select is(tap.ws_call(:owner, :'deliver' || '''d-1'', ' || :'r1b' || '::jsonb)'), '22023:delivery_conflict',
  'WS-T-20-02 the same delivery id with another body is a conflict');
select is(tap.ws_call(:owner, :'deliver' || '''d-1'', ' || :'r1sha2' || '::jsonb)'), '22023:delivery_conflict',
  'WS-T-20-02 the same delivery id and digest for another sha is a conflict, not a replay');
select is(tap.ws_call(:owner, :'deliver' || '''d-2'', ' || :'rzero' || '::jsonb)'), '22023:invalid_delivery',
  'WS-T-20-01 an all-zero sha (a deleted branch) is rejected');
create temp table ws_first as select tap.ws_value(:owner, :'deliver' || '''d-3'', ' || :'r1' || '::jsonb)') as v;
select is((select (v->'value'->>'receivedAt')::timestamptz from ws_first),
  (select received_at from workspace_private.repository_receipt where delivery_id = 'd-3'),
  'WS-T-20-02 the first response carries the stored receipt time');
select is((tap.ws_value(:owner, :'deliver' || '''d-3'', ' || :'r1' || '::jsonb)')->'value'->>'receivedAt')::timestamptz,
  (select received_at from workspace_private.repository_receipt where delivery_id = 'd-3'),
  'WS-T-20-02 a replay carries the same receipt time');
select is((select count(*)::int from workspace_private.repository_receipt), 2,
  'WS-T-20-02 repeated deliveries leave one receipt per delivery id');
select throws_ok(
  $$ insert into workspace_private.repository_receipt (owner_subject, delivery_id, repository, sha, body_digest)
     values ('5d7c2b1e-0000-4000-8000-0000000000e1', 'd-1', 'example-org/example-repo', repeat('0', 40),
             decode(repeat('aa', 32), 'hex')) $$,
  '23505', null, 'WS-T-20-02 a second receipt for one delivery id fails the key, whatever writes it');

-- WS-T-20-03 and WS-T-20-05: immutable snapshots of the public projection only.
select is(tap.ws_call(:owner, :'snap' || :'s1' || ', ' || :'repo' || ', ' || :'dig1' || ', ' || :'projprivate' || '::jsonb)'),
  '22023:invalid_content', 'WS-T-20-05 a projection with a field outside the public allowlist is refused');
select is(tap.ws_call(:owner, :'snap' || '''abc'', ' || :'repo' || ', ' || :'dig1' || ', ' || :'proj' || '::jsonb)'),
  '22023:invalid_request', 'WS-T-20-03 a snapshot needs the exact 40-hex sha');
select is(tap.ws_call(:owner, :'snap' || :'s1' || ', ' || :'repo' || ', ' || :'dig1' || ', ' || :'proj' || '::jsonb)'), 'ok',
  'WS-T-20-03 the owner stores a snapshot at an exact sha');
select is(tap.ws_value(:owner, :'snap' || :'s1' || ', ' || :'repo' || ', ' || :'dig1' || ', ' || :'proj' || '::jsonb)')->'value'->>'replayed',
  'true', 'WS-T-20-03 the same snapshot again is a replay');
select is(tap.ws_call(:owner, :'snap' || :'s1' || ', ' || :'repo' || ', ' || :'dig2' || ', ' || :'proj' || '::jsonb)'),
  '22023:snapshot_immutable', 'WS-T-20-03 other content at the same sha is refused: a stored snapshot is never replaced');
select throws_ok($$ update workspace_private.repository_snapshot set repository = 'example-org/other' $$,
  '22023', 'snapshot_immutable', 'WS-T-20-03 a snapshot cannot be updated, whatever writes it');
select throws_ok($$ delete from workspace_private.repository_snapshot $$,
  '22023', 'snapshot_immutable', 'WS-T-20-03 a snapshot cannot be deleted');
select throws_ok($$ truncate workspace_private.repository_snapshot cascade $$,
  '22023', 'snapshot_immutable', 'WS-T-20-03 snapshots cannot be truncated');

-- WS-T-20-03 and WS-T-OPS-01: the pointer only moves forward.
select is(tap.ws_call(:owner, :'adv' || :'s2' || ', 2, ''descendant'')'), '22023:snapshot_missing',
  'WS-T-20-03 the pointer cannot point at a sha with no stored snapshot');
select is(tap.ws_call(:owner, :'adv' || :'s1' || ', 1, ''sideways'')'), '22023:invalid_request',
  'WS-T-20-03 an unknown relation is rejected');
select is(tap.ws_value(:owner, :'adv' || :'s1' || ', 1, ''descendant'')')->'value'->>'outcome', 'initial',
  'WS-T-20-03 the first pointer is set to the first snapshot');
select is(tap.ws_call(:owner, :'snap' || :'s2' || ', ' || :'repo' || ', ' || :'dig2' || ', ' || :'proj' || '::jsonb)'), 'ok',
  'WS-T-20-03 a second snapshot is stored');
select is(tap.ws_call(:owner, :'snap' || :'s3' || ', ' || :'repo' || ', ' || :'dig2' || ', ' || :'proj' || '::jsonb)'), 'ok',
  'WS-T-20-03 a third snapshot is stored');
select is(tap.ws_call(:owner, :'adv' || :'s3' || ', 3, ''descendant'')'), 'ok',
  'WS-T-OPS-01 a newer snapshot that arrives first moves the pointer');
select is((select sha || ':' || epoch || ':' || sequence from workspace_private.repository_pointer),
  '0000000000000000000000000000000000000003:1:3', 'WS-T-20-03 the pointer is at the third snapshot, epoch 1');
select is(tap.ws_value(:owner, :'adv' || :'s2' || ', 2, ''ancestor'')')->'value'->>'outcome', 'stale',
  'WS-T-OPS-01 a delayed older snapshot is stale');
select is((select sha || ':' || epoch || ':' || sequence from workspace_private.repository_pointer),
  '0000000000000000000000000000000000000003:1:3', 'WS-T-20-03 an older snapshot did not replace the pointer');
select is(tap.ws_call(:owner, :'adv' || :'s2' || ', 2, ''descendant'')'), '22023:invalid_ordering',
  'WS-T-OPS-01 a descendant claim with a lower sequence than the pointer is refused');
select is(tap.ws_call(:owner, :'adv' || :'s2' || ', 5, ''descendant'')'), 'ok',
  'WS-T-OPS-01 sanity: a higher sequence is the caller''s verified fact and moves the pointer');
select is(tap.ws_call(:owner, :'adv' || :'s3' || ', 9, ''same'')'), '22023:invalid_ordering',
  'WS-T-OPS-01 a same-sha claim with another sequence is refused');
select is(tap.ws_value(:owner, :'adv' || :'s2' || ', 5, ''same'')')->'value'->>'outcome', 'duplicate',
  'WS-T-20-02 a repeated move is a duplicate: only the verification time moves');
select is(tap.ws_value(:owner, :'adv' || :'s1' || ', 7, ''diverged'')')->'value'->>'outcome', 'reconcile_required',
  'WS-T-20-03 a diverged history (force push) never moves the pointer by itself');
select is((select sha || ':' || epoch || ':' || sequence from workspace_private.repository_pointer),
  '0000000000000000000000000000000000000002:1:5', 'WS-T-20-03 the pointer is unchanged by the diverged report');
select throws_ok($$ update workspace_private.repository_pointer set sequence = 1 $$,
  '22023', 'pointer_backwards', 'WS-T-OPS-01 a direct write cannot lower the pointer sequence');
select throws_ok($$ update workspace_private.repository_pointer set epoch = epoch - 1, sequence = sequence + 9 $$,
  '22023', 'pointer_backwards', 'WS-T-OPS-01 a direct write cannot lower the epoch even with a higher sequence');
select throws_ok($$ update workspace_private.repository_pointer set sha = repeat('1', 40), sequence = sequence + 1 $$,
  '23503', null, 'WS-T-20-03 a direct write cannot point at a sha with no snapshot');
select throws_ok(
  $$ update workspace_private.repository_pointer set sha = '0000000000000000000000000000000000000001' $$,
  '22023', 'pointer_backwards', 'WS-T-OPS-01 a direct write cannot change the sha without raising the version');
select is((select count(*)::int from workspace_private.repository_pointer), 1,
  'WS-T-20-03 there is a single current pointer');

-- Force-push reconciliation: explicit, recorded, a new epoch.
select is(tap.ws_call(:other, :'recon' || :'s1' || ', 1)'), '42501:Workspace access denied',
  'WS-T-02-02 only the owner reconciles');
select is(tap.ws_call(:owner, :'recon' || :'s9' || ', 1)'), '22023:snapshot_missing',
  'WS-T-20-03 reconciliation needs a stored snapshot');
select is(tap.ws_call(:owner, :'recon' || :'s2' || ', 1)'), '22023:invalid_request',
  'WS-T-20-03 reconciliation to the sha already current is refused');
select is(tap.ws_value(:owner, :'recon' || :'s1' || ', 2)')->'value'->>'epoch', '2',
  'WS-T-20-03 an approved reconciliation starts a new epoch');
select is(tap.ws_value(:owner, :'recon' || :'s1' || ', 2)')->'value'->>'epoch', '2',
  'WS-T-20-03 a repeated reconciliation succeeds and keeps the epoch');
select is((select sha || ':' || epoch || ':' || sequence from workspace_private.repository_pointer),
  '0000000000000000000000000000000000000001:2:2', 'WS-T-20-03 the pointer moved to the reconciled snapshot with its own sequence');
select is((select from_sha || '>' || to_sha || ' ' || from_epoch || '>' || to_epoch
             from workspace_private.repository_reconciliation),
  '0000000000000000000000000000000000000002>0000000000000000000000000000000000000001 1>2', 'WS-T-20-03 the reconciliation is recorded');
select is(tap.ws_value(:owner, :'adv' || :'s2' || ', 5, ''diverged'')')->'value'->>'outcome', 'reconcile_required',
  'WS-T-OPS-01 the old history cannot take the pointer back after reconciliation');

-- Timestamps never go backwards (a call that waited on the lock), and the pointer keeps its owner.
update workspace_private.repository_pointer set verified_at = now() + interval '1 hour';
select is(tap.ws_call(:owner, :'snap' || :'s4' || ', ' || :'repo' || ', ' || :'dig2' || ', ' || :'proj' || '::jsonb)'), 'ok',
  'WS-T-20-03 a fourth snapshot is stored');
select is(tap.ws_call(:owner, :'adv' || :'s4' || ', 3, ''descendant'')'), 'ok',
  'WS-T-OPS-01 a move whose clock is behind the committed verification time is not a spurious pointer_backwards');
select ok((select verified_at >= now() + interval '59 minutes' from workspace_private.repository_pointer),
  'WS-T-OPS-01 the move keeps the later of the stored and the new verification time');
select throws_ok($$ update workspace_private.repository_pointer set owner_subject = gen_random_uuid() $$,
  '22023', 'pointer_owner_immutable', 'WS-T-SEC-01 the pointer cannot change owner');
select throws_ok(
  $$ insert into workspace_private.repository_reconciliation (owner_subject, from_sha, to_sha, from_epoch, to_epoch)
     values ('5d7c2b1e-0000-4000-8000-0000000000e1', repeat('1', 40), repeat('2', 40), 5, 7) $$,
  '23514', null, 'WS-T-20-03 a reconciliation moves exactly one epoch');
select throws_ok(
  $$ insert into workspace_private.repository_reconciliation (owner_subject, from_sha, to_sha, from_epoch, to_epoch)
     values ('5d7c2b1e-0000-4000-8000-0000000000e1', repeat('1', 40), repeat('1', 40), 8, 9) $$,
  '23514', null, 'WS-T-20-03 a reconciliation moves to another sha');
select is(tap.ws_call(:owner, :'snap' || '''0000000000000000000000000000000000000005'', ' || :'repo' || ', ' || :'dig2' || ', ' || :'projdup' || '::jsonb)'),
  '22023:invalid_content', 'WS-T-20-05 a projection with a repeated item id is refused');
select is(tap.ws_call(:owner, :'snap' || '''0000000000000000000000000000000000000005'', ' || :'repo' || ', ' || :'dig2' || ', ' || :'projlong' || '::jsonb)'),
  '22023:invalid_content', 'WS-T-20-05 an over-long field is refused');

-- WS-T-20-04: attempts, idempotent per id.
select is(tap.ws_call(:owner, :'att' || :'at1' || ', ''webhook'', ''bogus'', ' || :'s1' || ')'), '22023:invalid_request',
  'WS-T-20-04 an unknown outcome is rejected');
select is(tap.ws_call(:owner, :'att' || :'at1' || ', ''repair'', ''advanced'', ' || :'s1' || ')'), 'ok',
  'WS-T-20-04 the owner records a repair attempt');
select is(tap.ws_value(:owner, :'att' || :'at1' || ', ''repair'', ''advanced'', ' || :'s1' || ')')->'value'->>'replayed', 'true',
  'WS-T-20-04 the same attempt again is a replay');
select is(tap.ws_call(:owner, :'att' || :'at1' || ', ''repair'', ''stale'', ' || :'s1' || ')'), '22023:operation_conflict',
  'WS-T-20-04 another outcome under the same attempt id is a conflict');

-- The all-zero sha (git's "no commit") is never a snapshot, pointer or attempt sha.
\set zero '''0000000000000000000000000000000000000000'''
select is(tap.ws_call(:owner, :'snap' || :'zero' || ', ' || :'repo' || ', ' || :'dig1' || ', ' || :'proj' || '::jsonb)'),
  '22023:invalid_request', 'WS-T-20-03 a snapshot cannot be keyed by the all-zero sha');
select is(tap.ws_call(:owner, :'adv' || :'zero' || ', 9, ''descendant'')'), '22023:invalid_request',
  'WS-T-20-03 the pointer cannot move to the all-zero sha');
select is(tap.ws_call(:owner, :'recon' || :'zero' || ', 9)'), '22023:invalid_request',
  'WS-T-20-03 reconciliation cannot target the all-zero sha');
select is(tap.ws_call(:owner, :'att' || '''00000000-0000-4000-8000-0000000000c9'', ''repair'', ''stale'', ' || :'zero' || ')'),
  '22023:invalid_request', 'WS-T-20-04 an attempt cannot record the all-zero sha');

-- Owner binding: a revoked owner and a newly bound owner reach none of the earlier rows.
update workspace_private.owner_binding set revoked_at = now();
select is(tap.ws_call(:owner, :'adv' || :'s1' || ', 9, ''descendant'')'), '42501:Workspace access denied',
  'WS-T-02-04 a revoked owner cannot move the pointer');
update workspace_private.owner_binding set subject = '5d7c2b1e-0000-4000-8000-0000000000e2', revoked_at = null;
select is(tap.ws_call(:other, :'adv' || :'s1' || ', 9, ''descendant'')'), '22023:snapshot_missing',
  'WS-T-02-03 a newly bound owner has none of the earlier owner''s snapshots');
select is((select count(*)::int from workspace_private.repository_pointer), 1,
  'WS-T-02-03 a newly bound owner did not move the earlier owner''s pointer');
select * from finish();
rollback;
