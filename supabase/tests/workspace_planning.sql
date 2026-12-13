-- DP-01 private planning (WS-T-02-05, WS-T-SEC-01/02, WS-T-03, WS-T-CMD-01): table and function privileges, RLS,
-- denial for unbound callers, typed rejections, history values and source reconciliation.
begin;
\ir _helpers.psql
select plan(27);
grant workspace_executor to postgres with set true;

-- Typed rejection code of one call: the SQLSTATE, plus the message for the typed 22023 codes and the guard's
-- 42501 denial, so a missing grant cannot pass as an owner-guard denial (no row content).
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

create temp view ws_tables as
  select c.oid, c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'workspace_private' and c.relkind = 'r';

select is_empty(
  $$ select relname from ws_tables where not (select relrowsecurity from pg_class where oid = ws_tables.oid) $$,
  'WS-T-SEC-01 every private planning table has row-level security enabled');
select is_empty(
  $$ select r.rolname || ' ' || t.relname || ' ' || v.p
     from ws_tables t cross join (values ('anon'), ('authenticated'), ('service_role')) r(rolname)
     cross join (values ('SELECT'), ('INSERT'), ('UPDATE'), ('DELETE')) v(p)
     where has_table_privilege(r.rolname, t.oid, v.p)
        or (v.p <> 'DELETE' and has_any_column_privilege(r.rolname, t.oid, v.p)) $$,
  'WS-T-SEC-01 API roles hold no privilege on any private planning table');
select is_empty(
  $$ select relname from ws_tables where has_table_privilege('workspace_executor', oid, 'DELETE') $$,
  'WS-T-SEC-01 the executor deletes nothing from private planning tables');
select is_empty(
  $$ select relname from ws_tables
     where relname in ('source_revision', 'source_registry', 'owner_binding')
       and (has_table_privilege('workspace_executor', oid, 'INSERT')
            or has_any_column_privilege('workspace_executor', oid, 'UPDATE')) $$,
  'WS-T-SEC-01 source publication and owner binding stay operator actions');
select is_empty(
  $$ select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'workspace_private'
       and (has_function_privilege('anon', p.oid, 'EXECUTE') or has_function_privilege('authenticated', p.oid, 'EXECUTE')
            or has_function_privilege('service_role', p.oid, 'EXECUTE')) $$,
  'WS-T-SEC-01 no private planning function is executable by API roles');
select is_empty(
  $$ select n.nspname || '.' || c.relname || ' ' || v.p
     from pg_class c join pg_namespace n on n.oid = c.relnamespace
     cross join (values ('SELECT'), ('INSERT'), ('UPDATE'), ('DELETE')) v(p)
     where n.nspname in ('public', 'private') and c.relkind in ('r', 'p', 'v', 'm')
       and (has_table_privilege('workspace_executor', c.oid, v.p)
            or (v.p <> 'DELETE' and has_any_column_privilege('workspace_executor', c.oid, v.p))) $$,
  'WS-T-02-05 the planning executor holds no journal table privilege');

-- Fixture: one bound owner, one unrelated account, a published source with a decision and a proposal.
select tap.new_account('5d7c2b1e-0000-4000-8000-000000000001', 'ws-plan-owner@example.test');
select tap.new_account('5d7c2b1e-0000-4000-8000-000000000002', 'ws-plan-other@example.test');
insert into workspace_private.owner_binding (subject) values ('5d7c2b1e-0000-4000-8000-000000000001');
insert into workspace_private.source_revision (source_sha, snapshot_digest, schema_version)
  values (repeat('1', 40), repeat('a', 64), 1), (repeat('2', 40), repeat('a', 64), 1);
insert into workspace_private.source_registry values
  (repeat('1', 40), 'decision:PA-001', 'PA-001', 'decision', repeat('b', 64)),
  (repeat('1', 40), 'decision:PA-002', 'PA-002', 'decision', repeat('b', 64)),
  (repeat('1', 40), 'proposal:PF-001', 'PF-001', 'proposal', repeat('b', 64)),
  (repeat('2', 40), 'decision:PA-001', 'PA-001', 'decision', repeat('c', 64)),
  (repeat('2', 40), 'proposal:PF-001', 'PF-001', 'proposal', repeat('b', 64));
insert into workspace_private.planning_head (source_sha) values (repeat('1', 40));

\set owner '''5d7c2b1e-0000-4000-8000-000000000001'''
\set other '''5d7c2b1e-0000-4000-8000-000000000002'''
\set mutate 'select public.workspace_mutate_planning(1::smallint, '
\set first_sha '''1111111111111111111111111111111111111111'''
\set next_sha '''2222222222222222222222222222222222222222'''

select is(tap.ws_call(:other, :'mutate' || 'gen_random_uuid(), ' || :'first_sha' || ', ''decision:PA-001'', 0, ''{"priority":"high"}'')'),
  '42501:Workspace access denied', 'WS-T-02-02 an unbound caller cannot save planning');
select is(tap.ws_call(null, 'select public.workspace_reconcile_planning(1::smallint, gen_random_uuid(), ' || :'first_sha' || ', ''decision:PA-001'')'),
  '42501:Workspace access denied', 'WS-T-02-01 a caller without a subject cannot reconcile');
select is((select count(*)::int from workspace_private.planning_item), 0, 'WS-T-02-02 denied calls leave no planning row');

select is(tap.ws_call(:owner, :'mutate' || 'gen_random_uuid(), ' || :'first_sha' || ', ''proposal:PF-001'', 0, ''{"outcome":"approve"}'')'),
  '22023:invalid_key', 'WS-T-CMD-01 a decision outcome on a proposal is rejected');
select is(tap.ws_call(:owner, :'mutate' || 'gen_random_uuid(), ' || :'first_sha' || ', ''decision:PA-001'', 0, ''{"owner":"x"}'')'),
  '22023:invalid_patch', 'WS-T-CMD-01 an unknown patch field is rejected');
select is(tap.ws_call(:owner, :'mutate' || 'gen_random_uuid(), ' || :'first_sha' || ', ''decision:PA-001'', 0, jsonb_build_object(''note'', repeat(''x'', 4001)))'),
  '22023:invalid_patch', 'WS-T-CMD-01 a note longer than 4,000 characters is rejected');
select is(tap.ws_call(:owner, 'select public.workspace_get_planning(1::smallint, ' || :'first_sha' || ', array(select ''k'' || g from generate_series(1, 101) g))'),
  '22023:invalid_request', 'WS-T-CMD-01 a read of more than 100 keys is rejected');

select is(tap.ws_call(:owner, :'mutate' || '''00000000-0000-4000-8000-0000000000a1'', ' || :'first_sha' || ', ''decision:PA-001'', 0, ''{"priority":"high","rationale":"First"}'')'),
  'ok', 'WS-T-03 the owner saves a decision');
select is(tap.ws_call(:owner, :'mutate' || '''00000000-0000-4000-8000-0000000000a2'', ' || :'first_sha' || ', ''decision:PA-001'', 1, ''{"rationale":"Second"}'')'),
  'ok', 'WS-T-03 the owner changes the rationale');
select is(tap.ws_call(:owner, :'mutate' || '''00000000-0000-4000-8000-0000000000a3'', ' || :'first_sha' || ', ''decision:PA-002'', 0, ''{"outcome":"defer"}'')'),
  'ok', 'WS-T-03 the owner saves a second decision');
select results_eq(
  $$ select item_revision, rationale from workspace_private.planning_item_version
     where stable_key = 'decision:PA-001' order by item_revision $$,
  $$ values (1::bigint, 'First'::text), (2::bigint, 'Second'::text) $$,
  'WS-T-03 history keeps the earlier rationale value of every revision');

-- The trusted publisher activates a source in which PA-001 changed and PA-002 was removed.
update workspace_private.planning_head set source_sha = repeat('2', 40) where singleton;
select is(tap.ws_call(:owner, :'mutate' || 'gen_random_uuid(), ' || :'next_sha' || ', ''decision:PA-001'', 2, ''{"priority":"low"}'')'),
  '22023:stale_source', 'WS-T-03 a changed source blocks editing until reconciled');
select is(tap.ws_call(:other, 'select public.workspace_reconcile_planning(1::smallint, gen_random_uuid(), ' || :'next_sha' || ', ''decision:PA-001'')'),
  '42501:Workspace access denied', 'WS-T-02-02 an unbound caller cannot reconcile');
select is(tap.ws_call(:owner, 'select public.workspace_reconcile_planning(1::smallint, gen_random_uuid(), ' || :'next_sha' || ', ''decision:PA-002'')'),
  '22023:invalid_key', 'WS-T-03 a key removed from the active source stays archived');
select is(tap.ws_call(:owner, 'select public.workspace_reconcile_planning(1::smallint, ''00000000-0000-4000-8000-0000000000b1'', ' || :'next_sha' || ', ''decision:PA-001'')'),
  'ok', 'WS-T-03 the owner reconciles a changed item');
select results_eq(
  $$ select source_sha, item_revision, priority, rationale from workspace_private.planning_item where stable_key = 'decision:PA-001' $$,
  $$ values (repeat('2', 40), 4::bigint, 'high'::text, 'Second'::text) $$,
  'WS-T-03 reconciliation rebinds the item and keeps its values');
select is(tap.ws_call(:owner, :'mutate' || 'gen_random_uuid(), ' || :'next_sha' || ', ''decision:PA-001'', 4, ''{"priority":"low"}'')'),
  'ok', 'WS-T-03 the reconciled item can be edited again');
select is(tap.as_role('authenticated', :owner, 'select public.workspace_reconcile_planning(1::smallint, ''00000000-0000-4000-8000-0000000000b1'', ' || :'next_sha' || ', ''decision:PA-001'')')->'value'->'item'->>'revision',
  '4', 'WS-T-CMD-01 a retried reconciliation returns its stored receipt, not the current item');
select is(tap.ws_call(:owner, 'select public.workspace_reconcile_planning(1::smallint, ''00000000-0000-4000-8000-0000000000a1'', ' || :'next_sha' || ', ''decision:PA-001'')'),
  '22023:operation_conflict', 'WS-T-CMD-01 a mutate operation id cannot be reused for a reconciliation');
select is(tap.as_role('authenticated', :owner, 'select public.workspace_reconcile_planning(1::smallint, gen_random_uuid(), ' || :'next_sha' || ', ''decision:PA-001'')')->'value'->>'planningRevision',
  '5', 'WS-T-03 reconciling an item that is already current changes no revision');
select results_eq(
  $$ select fields from workspace_private.planning_history where stable_key = 'decision:PA-001' order by planning_revision $$,
  $$ values (array['priority', 'rationale']), (array['rationale']), (array['source']), (array['priority']) $$,
  'WS-T-03 history records each command, including the reconciliation');
select * from finish();
rollback;
