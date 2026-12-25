-- WS-24 on-demand work-package request (WS-T-OPS-02, WS-T-OPS-03; WS-T-SEC-01, WS-T-02-01..03): table privileges and
-- owner-only RLS, the owner's verbatim request (validated, idempotent per operation id), one live request per task,
-- the dispatch outcome transitions and the owner's list. Nothing here dispatches.
-- 20261215120000_workspace_wp_request.sql.
begin;
\ir _helpers.psql
select plan(33);
grant workspace_executor to postgres with set true;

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

select ok((select relrowsecurity from pg_class where oid = 'workspace_private.wp_request'::regclass),
  'WS-T-SEC-01 the request table has row-level security enabled');
select is_empty(
  $$ select r.rolname || ' ' || v.p from (values ('anon'), ('authenticated'), ('service_role')) r(rolname)
     cross join (values ('SELECT'), ('INSERT'), ('UPDATE'), ('DELETE')) v(p)
     where has_table_privilege(r.rolname, 'workspace_private.wp_request', v.p)
        or (v.p <> 'DELETE' and has_any_column_privilege(r.rolname, 'workspace_private.wp_request', v.p)) $$,
  'WS-T-SEC-01 API roles hold no privilege on requests');
select ok(not has_table_privilege('workspace_executor', 'workspace_private.wp_request', 'DELETE'),
  'WS-T-SEC-01 the executor deletes no request');
select is_empty(
  $$ select r.rolname || ' ' || f from (values ('anon'), ('service_role')) r(rolname)
     cross join (values ('public.workspace_request_wp(smallint,uuid,jsonb)'),
                        ('public.workspace_settle_wp_request(smallint,uuid,text,text)'),
                        ('public.workspace_list_wp_requests(smallint)')) s(f)
     where has_function_privilege(r.rolname, f, 'EXECUTE') $$,
  'WS-T-02-01 the request RPCs are not executable by anonymous or service roles');
select is((select count(*)::int from pg_proc where proname in ('workspace_request_wp', 'workspace_settle_wp_request',
            'workspace_list_wp_requests') and proowner = 'workspace_executor'::regrole and prosecdef), 3,
  'WS-T-SEC-01 the RPCs run with the executor''s rights, not the migration role''s');

select tap.new_account('5d7c2b1e-0000-4000-8000-0000000000e1', 'ws-wp-owner@example.test');
select tap.new_account('5d7c2b1e-0000-4000-8000-0000000000e2', 'ws-wp-other@example.test');
insert into workspace_private.owner_binding (subject) values ('5d7c2b1e-0000-4000-8000-0000000000e1');

\set owner '''5d7c2b1e-0000-4000-8000-0000000000e1'''
\set other '''5d7c2b1e-0000-4000-8000-0000000000e2'''
\set req 'select public.workspace_request_wp(1::smallint, '
\set settle 'select public.workspace_settle_wp_request(1::smallint, '
\set op1 '''00000000-0000-4000-8000-0000000000c1'''
\set op2 '''00000000-0000-4000-8000-0000000000c2'''
\set op3 '''00000000-0000-4000-8000-0000000000c3'''
\set b1 '''{"taskKey":"PT-046","approvalText":"Aprob PT-046 ca pachet de lucru.","sourceSha":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"}'''
\set b1changed '''{"taskKey":"PT-046","approvalText":"Aprob PT-046.","sourceSha":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"}'''
\set b2 '''{"taskKey":"PT-047","approvalText":"Aprob PT-047.","sourceSha":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"}'''
\set bkey '''{"taskKey":"WP-046","approvalText":"Aprob.","sourceSha":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"}'''
\set bline '''{"taskKey":"PT-046","approvalText":"Aprob\\nrm -rf","sourceSha":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"}'''
\set bextra '''{"taskKey":"PT-046","approvalText":"Aprob.","sourceSha":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","branch":"main"}'''

select is(tap.ws_call(null, :'req' || :'op1' || ', ' || :'b1' || '::jsonb)'), '42501:Workspace access denied',
  'WS-T-02-01 an anonymous caller cannot request a work package');
select is(tap.ws_call(:other, :'req' || :'op1' || ', ' || :'b1' || '::jsonb)'), '42501:Workspace access denied',
  'WS-T-02-02 a stranger cannot request a work package');
select is(tap.ws_call(:other, 'select public.workspace_list_wp_requests(1::smallint)'),
  '42501:Workspace access denied', 'WS-T-02-02 a stranger cannot list requests');

-- WS-T-OPS-02: the request is validated before anything is stored.
select is(tap.ws_call(:owner, :'req' || :'op1' || ', ' || :'bkey' || '::jsonb)'), '22023:invalid_wp_request',
  'WS-T-OPS-02 only a plan task id (PT-###) can be requested');
select is(tap.ws_call(:owner, :'req' || :'op1' || ', ' || :'bline' || '::jsonb)'), '22023:invalid_wp_request',
  'WS-T-OPS-02 an approval text with a control character (a line break) is rejected');
select is(tap.ws_call(:owner, :'req' || :'op1' || ', ' || :'bextra' || '::jsonb)'), '22023:invalid_wp_request',
  'WS-T-OPS-02 an unknown field (a branch) is rejected');
select is((select count(*)::int from workspace_private.wp_request), 0,
  'WS-T-OPS-02 refused and denied calls store nothing');

select is(tap.ws_value(:owner, :'req' || :'op1' || ', ' || :'b1' || '::jsonb)')->'value'->>'status', 'requested',
  'WS-T-OPS-02 the owner records a request');
select is((select approval_text from workspace_private.wp_request), 'Aprob PT-046 ca pachet de lucru.',
  'WS-T-OPS-02 the owner''s approval text is stored verbatim');
select is(tap.ws_value(:owner, :'req' || :'op1' || ', ' || :'b1' || '::jsonb)')->'value'->>'replayed', 'true',
  'WS-T-OPS-03 the same request again is an idempotent replay');
select is(tap.ws_call(:owner, :'req' || :'op1' || ', ' || :'b1changed' || '::jsonb)'), '22023:operation_conflict',
  'WS-T-OPS-03 another body under the same operation id is a conflict');
select is(tap.ws_call(:owner, :'req' || :'op2' || ', ' || :'b1' || '::jsonb)'), '22023:already_requested',
  'WS-T-OPS-03 a second request for a task with a live request is refused');

-- Outcome transitions.
select is(tap.ws_call(:owner, :'settle' || :'op3' || ', ''dispatched'', null)'), '22023:request_missing',
  'WS-T-OPS-03 an unknown request cannot be settled');
select is(tap.ws_call(:owner, :'settle' || :'op1' || ', ''merged'', null)'), '22023:invalid_request',
  'WS-T-OPS-03 only dispatched, dispatch_failed or ambiguous are outcomes');
select is(tap.ws_call(:owner, :'settle' || :'op1' || ', ''dispatch_failed'', ''Bad Detail'')'), '22023:invalid_request',
  'WS-T-OPS-03 a detail is a short code, never free text');
select is(tap.ws_value(:owner, :'settle' || :'op1' || ', ''dispatch_failed'', ''github_refused'')')->'value'->>'status',
  'dispatch_failed', 'WS-T-OPS-03 a refused dispatch is recorded');
select is(tap.ws_value(:owner, :'req' || :'op2' || ', ' || :'b1' || '::jsonb)')->'value'->>'status', 'requested',
  'WS-T-OPS-03 a definite failure frees the task for a new request');
select is(tap.ws_call(:owner, :'settle' || :'op1' || ', ''dispatched'', null)'), '22023:already_requested',
  'WS-T-OPS-03 the failed request cannot come back while the new one is live');
select is(tap.ws_value(:owner, :'settle' || :'op2' || ', ''ambiguous'', ''timeout'')')->'value'->>'attempts', '1',
  'WS-T-OPS-03 an attempt with no answer is recorded as ambiguous');
select is(tap.ws_value(:owner, :'settle' || :'op2' || ', ''dispatched'', null)')->'value'->>'status', 'dispatched',
  'WS-T-OPS-03 a retry after an ambiguous attempt can be recorded as dispatched');
select is(tap.ws_value(:owner, :'settle' || :'op2' || ', ''dispatched'', null)')->'value'->>'attempts', '2',
  'WS-T-OPS-03 a repeated dispatched settle succeeds and counts no new attempt');
select is(tap.ws_call(:owner, :'settle' || :'op2' || ', ''dispatch_failed'', null)'), '22023:invalid_transition',
  'WS-T-OPS-03 dispatched is final');
select is(tap.ws_call(:owner, :'settle' || :'op2' || ', ''ambiguous'', ''run_failed'')'), '22023:invalid_transition',
  'WS-T-OPS-03 only a failed run releases a dispatched request');
select is(tap.ws_value(:owner, :'settle' || :'op2' || ', ''dispatch_failed'', ''run_failed'')')->'value'->>'status',
  'dispatch_failed', 'WS-T-OPS-03 the owner releases a dispatched request whose run failed');

-- The list.
select is(tap.ws_call(:owner, :'req' || :'op3' || ', ' || :'b2' || '::jsonb)'), 'ok',
  'WS-T-OPS-02 another task can be requested');
select is(jsonb_array_length(tap.ws_value(:owner, 'select public.workspace_list_wp_requests(1::smallint)')->'value'),
  3, 'WS-T-02-03 the owner lists every request');
select is(tap.ws_value(:owner, 'select public.workspace_list_wp_requests(1::smallint)')->'value'->0->>'taskKey',
  'PT-047', 'WS-T-02-03 the list is newest first');

-- A newly bound owner sees none of the earlier owner's requests.
update workspace_private.owner_binding set subject = '5d7c2b1e-0000-4000-8000-0000000000e2';
select is(jsonb_array_length(tap.ws_value(:other, 'select public.workspace_list_wp_requests(1::smallint)')->'value'),
  0, 'WS-T-02-03 a newly bound owner lists none of the earlier owner''s requests');
select * from finish();
rollback;
