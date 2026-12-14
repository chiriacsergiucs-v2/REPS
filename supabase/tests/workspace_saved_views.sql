-- WS-15 saved views and synchronized preferences (WS-T-15, WS-T-15-01, WS-T-15-02, WS-T-15-03; WS-T-SEC-01,
-- WS-T-02-01..04): table privileges and owner-only RLS, the owner, a stranger, an anonymous caller and a revoked owner,
-- receipts, typed rejections, conflicts and stored obsolete fields. 20261214090000_workspace_saved_views.sql.
begin;
\ir _helpers.psql
select plan(35);
grant workspace_executor to postgres with set true;

-- Typed rejection code of one call, as in workspace_planning.sql: the SQLSTATE, plus the message for the typed 22023
-- codes and the guard's 42501 denial (no row content).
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
-- The value of one call made by the given subject, or its SQLSTATE.
create function tap.ws_value(p_sub uuid, p_sql text) returns jsonb language sql as $$
  select tap.as_role('authenticated', p_sub, p_sql)
$$;

select ok((select relrowsecurity from pg_class where oid = 'workspace_private.saved_view'::regclass),
  'WS-T-SEC-01 the saved-view table has row-level security enabled');
select is_empty(
  $$ select r.rolname || ' ' || v.p
     from (values ('anon'), ('authenticated'), ('service_role')) r(rolname)
     cross join (values ('SELECT'), ('INSERT'), ('UPDATE'), ('DELETE')) v(p)
     where has_table_privilege(r.rolname, 'workspace_private.saved_view', v.p)
        or (v.p <> 'DELETE' and has_any_column_privilege(r.rolname, 'workspace_private.saved_view', v.p)) $$,
  'WS-T-SEC-01 API roles hold no privilege on saved views');
select ok(not has_table_privilege('workspace_executor', 'workspace_private.saved_view', 'DELETE'),
  'WS-T-SEC-01 the executor deletes no saved view');
select is(
  (select string_agg(polname || ' ' || polcmd::text || ' ' || pg_get_expr(polqual, polrelid) || ' / '
            || pg_get_expr(polwithcheck, polrelid), '; ')
     from pg_policy where polrelid = 'workspace_private.saved_view'::regclass),
  'workspace_executor_owner_rows * (owner_subject = ( SELECT workspace_private.planning_actor() AS planning_actor)) / '
    || '(owner_subject = ( SELECT workspace_private.planning_actor() AS planning_actor))',
  'WS-T-SEC-01 the only policy admits the calling subject''s rows');
select is_empty(
  $$ select r.rolname || ' ' || f from (values ('anon'), ('service_role')) r(rolname)
     cross join (values ('public.workspace_list_views(smallint)'),
                        ('public.workspace_save_view(smallint,uuid,uuid,bigint,jsonb)')) s(f)
     where has_function_privilege(r.rolname, f, 'EXECUTE') $$,
  'WS-T-02-01 the saved-view RPCs are not executable by anonymous or service roles');

-- Fixture: one bound owner and one unrelated account. Saved views need no published source.
select tap.new_account('5d7c2b1e-0000-4000-8000-0000000000c1', 'ws-views-owner@example.test');
select tap.new_account('5d7c2b1e-0000-4000-8000-0000000000c2', 'ws-views-other@example.test');
insert into workspace_private.owner_binding (subject) values ('5d7c2b1e-0000-4000-8000-0000000000c1');

\set owner '''5d7c2b1e-0000-4000-8000-0000000000c1'''
\set other '''5d7c2b1e-0000-4000-8000-0000000000c2'''
\set save 'select public.workspace_save_view(1::smallint, '
\set list 'select public.workspace_list_views(1::smallint)'
\set view1 '''00000000-0000-4000-8000-0000000000d1'''
\set view2 '''00000000-0000-4000-8000-0000000000d2'''
\set prefs '''00000000-0000-4000-8000-0000000000d3'''
\set body '''{"kind":"view","name":"Decisions","queryVersion":1,"query":{"kind":["decision"],"sort":["impact:desc","id:asc"],"group":["domain"],"then":["readiness"],"col":["priority"]},"density":"compact","preferences":{}}'''

select is(tap.ws_call(null, :'list'), '42501:Workspace access denied', 'WS-T-02-01 an anonymous caller cannot list views');
select is(tap.ws_call(:other, :'list'), '42501:Workspace access denied', 'WS-T-02-02 a stranger cannot list views');
select is(tap.ws_call(:other, :'save' || 'gen_random_uuid(), ' || :'view1' || ', 0, ' || :'body' || ')'),
  '42501:Workspace access denied', 'WS-T-02-02 a stranger cannot save a view');
select is((select count(*)::int from workspace_private.saved_view), 0, 'WS-T-02-02 denied calls leave no saved view');

select is(tap.ws_call(:owner, :'save' || 'gen_random_uuid(), ' || :'view1' || ', 0, ''{"kind":"view","name":"X","queryVersion":1,"query":{},"density":"tiny","preferences":{}}'')'),
  '22023:invalid_view', 'WS-T-15 an unknown density is rejected');
select is(tap.ws_call(:owner, :'save' || 'gen_random_uuid(), ' || :'view1' || ', 0, ''{"kind":"view","name":"X","queryVersion":1,"query":{"kind":"decision"},"density":"compact","preferences":{}}'')'),
  '22023:invalid_view', 'WS-T-15 a query value that is not a list of strings is rejected');
select is(tap.ws_call(:owner, :'save' || 'gen_random_uuid(), ' || :'view1' || ', 0, ''{"kind":"view","name":"X","queryVersion":1,"query":{},"density":"compact","preferences":{},"owner":"x"}'')'),
  '22023:invalid_view', 'WS-T-15 an unknown view field is rejected');
select is(tap.ws_call(:owner, :'save' || 'gen_random_uuid(), ' || :'view1' || ', 0, ''{"kind":"view","name":" X","queryVersion":1,"query":{},"density":"compact","preferences":{}}'')'),
  '22023:invalid_view', 'WS-T-15 an untrimmed name is rejected');

select is(tap.ws_call(:owner, :'save' || '''00000000-0000-4000-8000-0000000000e1'', ' || :'view1' || ', 0, ' || :'body' || ')'),
  'ok', 'WS-T-15-01 the owner saves a view');
select is(tap.ws_value(:owner, :'list')->'value'->'views'->0->'query',
  '{"kind":["decision"],"sort":["impact:desc","id:asc"],"group":["domain"],"then":["readiness"],"col":["priority"]}'::jsonb,
  'WS-T-15-01 the saved filters, sorts, grouping and columns are returned unchanged');
select is(tap.ws_value(:owner, :'list')->'value'->'views'->0->>'queryVersion', '1',
  'WS-T-15-01 the query schema version is returned with the view');
select is(tap.ws_value(:owner, :'save' || '''00000000-0000-4000-8000-0000000000e1'', ' || :'view1' || ', 0, ' || :'body' || ')')->'value'->'view'->>'revision',
  '1', 'WS-T-15 a retried save returns its stored receipt');
select is(tap.ws_call(:owner, :'save' || '''00000000-0000-4000-8000-0000000000e1'', ' || :'view2' || ', 0, ' || :'body' || ')'),
  '22023:operation_conflict', 'WS-T-15 an operation id cannot be reused for another request');
select is(tap.ws_call(:owner, :'save' || 'gen_random_uuid(), ' || :'view2' || ', 0, ' || replace(:'body', 'Decisions', 'decisions') || ')'),
  '22023:duplicate_name', 'WS-T-15 a second view with the same name, in any case, is rejected');
select is(tap.ws_call(:owner, :'save' || 'gen_random_uuid(), ' || :'view1' || ', 0, ' || :'body' || ')'),
  '22023:stale_revision', 'WS-T-15 a save from a stale revision is a conflict, not an overwrite');
select is(tap.ws_call(:owner, :'save' || 'gen_random_uuid(), ' || :'view1' || ', 1, ' || replace(:'body', '"compact"', '"comfortable"') || ')'),
  'ok', 'WS-T-15 the owner replaces the view from its current revision');
select is(tap.ws_value(:owner, :'list')->'value'->'views'->0->>'density', 'comfortable',
  'WS-T-15 the replaced view carries the new density');

-- WS-T-15-02: the preferences row. Two sessions of the owner are two calls with the same subject.
select is(tap.ws_call(:owner, :'save' || 'gen_random_uuid(), ' || :'prefs' || ', 0, ''{"kind":"preferences","density":"compact","preferences":{}}'')'),
  'ok', 'WS-T-15-02 one session saves the density preference');
select is((select v->>'density' from jsonb_array_elements(tap.ws_value(:owner, :'list')->'value'->'views') v
           where v->>'kind' = 'preferences'), 'compact',
  'WS-T-15-02 another session reads the synchronized density');
select is(tap.ws_call(:owner, :'save' || 'gen_random_uuid(), gen_random_uuid(), 0, ''{"kind":"preferences","density":"comfortable","preferences":{}}'')'),
  '22023:stale_revision', 'WS-T-15-02 a second preferences row from another device is a conflict');
select is(tap.ws_call(:owner, :'save' || 'gen_random_uuid(), ' || :'prefs' || ', 1, null)'),
  '22023:invalid_key', 'WS-T-15-02 the preferences row cannot be deleted');

-- WS-T-15-03: a field this client version does not know, or a later query version, is stored and returned as sent.
select is(tap.ws_call(:owner, :'save' || 'gen_random_uuid(), ' || :'view2' || ', 0, ''{"kind":"view","name":"Later client","queryVersion":2,"query":{"owner":["someone"],"kind":["task"]},"density":"compact","preferences":{"legacy":true}}'')'),
  'ok', 'WS-T-15-03 a view with fields this version does not know is accepted');
select is((select v - 'id' - 'updatedAt' from jsonb_array_elements(tap.ws_value(:owner, :'list')->'value'->'views') v
           where v->>'name' = 'Later client'),
  '{"kind":"view","name":"Later client","queryVersion":2,"query":{"owner":["someone"],"kind":["task"]},"density":"compact","preferences":{"legacy":true},"revision":1,"deleted":false}'::jsonb,
  'WS-T-15-03 its unknown fields and version are returned unchanged, never dropped');

select is(tap.ws_call(:owner, :'save' || 'gen_random_uuid(), ' || :'view2' || ', 1, null)'), 'ok',
  'WS-T-15 the owner deletes a view');
select is(jsonb_array_length(tap.ws_value(:owner, :'list')->'value'->'views'), 2,
  'WS-T-15 a deleted view is no longer listed');
select is(tap.ws_call(:owner, :'save' || 'gen_random_uuid(), ' || :'view2' || ', 2, ' || :'body' || ')'),
  '22023:invalid_key', 'WS-T-15 a deleted view cannot be saved again');

-- Owner-scoped rows: rebinding the environment to another subject shows that subject none of the earlier owner's views.
update workspace_private.owner_binding set revoked_at = now();
select is(tap.ws_call(:owner, :'list'), '42501:Workspace access denied', 'WS-T-02-04 a revoked owner cannot list views');
select is(tap.ws_call(:owner, :'save' || 'gen_random_uuid(), ' || :'view1' || ', 2, null)'),
  '42501:Workspace access denied', 'WS-T-02-04 a revoked owner cannot delete a view');
update workspace_private.owner_binding set subject = :owner::uuid, revoked_at = null;
update workspace_private.owner_binding set subject = :other::uuid;
select is(tap.ws_value(:other, :'list')->'value'->'views', '[]'::jsonb,
  'WS-T-02-03 a newly bound owner sees none of the earlier owner''s views');
select is(tap.ws_call(:other, :'save' || 'gen_random_uuid(), ' || :'view1' || ', 0, ' || :'body' || ')'),
  '22023:invalid_key', 'WS-T-15 a view id held by another subject is never changed and fails as a typed invalid_key');
select * from finish();
rollback;
