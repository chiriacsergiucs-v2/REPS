begin;
\ir _helpers.psql
select plan(15);
grant workspace_executor to postgres with set true;

select ok(not has_schema_privilege('anon', 'workspace_private', 'USAGE'), 'WS-T-02-01 anonymous schema access denied');
select ok(not has_schema_privilege('authenticated', 'workspace_private', 'USAGE'), 'WS-T-02-02 browser schema access denied');
select ok(not has_table_privilege('workspace_executor', 'workspace_private.owner_binding', 'UPDATE'),
  'WS-T-SEC-01 executor cannot mutate binding');
select ok(not has_schema_privilege('workspace_executor', 'public', 'CREATE'), 'WS-T-SEC-01 executor cannot create public objects');
select is_empty(
  $$ select n.nspname || '.' || c.relname || ' ' || v.p
     from pg_class c join pg_namespace n on n.oid = c.relnamespace
     cross join (values ('SELECT'), ('INSERT'), ('UPDATE'), ('DELETE')) v(p)
     where n.nspname in ('public', 'private') and c.relkind in ('r', 'p', 'v', 'm')
       and (has_table_privilege('workspace_executor', c.oid, v.p)
            or (v.p <> 'DELETE' and has_any_column_privilege('workspace_executor', c.oid, v.p))) $$,
  'WS-T-02-05 executor holds no journal table privilege');
select is_empty(
  $$ select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname in ('public', 'private') and has_function_privilege('workspace_executor', p.oid, 'EXECUTE')
       -- The Workspace RPCs (DP-01, WS-15, WS-20, WS-23, WS-24) are owned by the executor; every other function is journal or platform code.
       and p.oid::regprocedure::text not in (
         'workspace_get_planning(smallint,text,text[],bigint)',
         'workspace_mutate_planning(smallint,uuid,text,text,bigint,jsonb)',
         'workspace_preview_legacy(smallint,text,text)',
         'workspace_import_legacy(smallint,uuid,text,text,text)',
         'workspace_reconcile_planning(smallint,uuid,text,text)',
         'workspace_list_views(smallint)',
         'workspace_save_view(smallint,uuid,uuid,bigint,jsonb)',
         'workspace_record_execution_intent(smallint,uuid,jsonb)',
         'workspace_claim_execution(smallint,uuid,uuid,integer)',
         'workspace_take_execution_lease(smallint,uuid,integer)',
         'workspace_apply_execution_event(smallint,uuid,bigint,text)',
         'workspace_record_repository_delivery(smallint,text,jsonb)',
         'workspace_record_repository_snapshot(smallint,text,text,text,jsonb)',
         'workspace_advance_repository_pointer(smallint,text,bigint,text)',
         'workspace_reconcile_repository_pointer(smallint,text,bigint)',
         'workspace_record_repository_attempt(smallint,uuid,text,text,text)',
         'workspace_request_wp(smallint,uuid,jsonb)',
         'workspace_settle_wp_request(smallint,uuid,text,text)',
         'workspace_list_wp_requests(smallint)') $$,
  'WS-T-02-05 executor executes no journal function');
select is_empty(
  $$ select r.rolname || ' ' || v.p from (values ('anon'), ('authenticated'), ('service_role')) r(rolname)
     cross join (values ('SELECT'), ('INSERT'), ('UPDATE'), ('DELETE')) v(p)
     where has_table_privilege(r.rolname, 'workspace_private.owner_binding', v.p) $$,
  'WS-T-SEC-01 API roles hold no owner binding privilege');
select is_empty(
  $$ select r.rolname from (values ('anon'), ('authenticated'), ('service_role')) r(rolname)
     where has_function_privilege(r.rolname, 'workspace_private.require_owner()', 'EXECUTE') $$,
  'WS-T-SEC-01 API roles cannot run the owner guard');
select ok(not has_table_privilege('workspace_executor', 'workspace_private.owner_binding', 'INSERT')
          and not has_table_privilege('workspace_executor', 'workspace_private.owner_binding', 'DELETE'),
  'WS-T-SEC-01 executor cannot bind or unbind an owner');
select ok((select relrowsecurity from pg_class where oid = 'workspace_private.owner_binding'::regclass),
  'WS-T-SEC-01 owner binding has row-level security enabled');

select tap.new_account('b513ac37-f941-48a6-ba28-3ac3a1305990', 'ws-owner@example.test');
insert into workspace_private.owner_binding (subject) values ('b513ac37-f941-48a6-ba28-3ac3a1305990');
select tap.new_account('902d0868-9707-4e90-8c82-8e905c2055d8', 'ws-other@example.test');
select throws_ok(
  $$ insert into workspace_private.owner_binding (subject) values ('902d0868-9707-4e90-8c82-8e905c2055d8') $$,
  '23505', null, 'WS-T-02-02 a second owner binding is rejected');

select is(tap.as_role('workspace_executor', '902d0868-9707-4e90-8c82-8e905c2055d8',
  'select 1 from workspace_private.require_owner()')->>'sqlstate', '42501', 'WS-T-02-02 unrelated subject denied');
select ok(not (tap.as_role('workspace_executor', 'b513ac37-f941-48a6-ba28-3ac3a1305990',
  'select 1 from workspace_private.require_owner()') ? 'sqlstate'), 'WS-T-02-03 bound subject allowed');

update workspace_private.owner_binding set revoked_at = now();
select is(tap.as_role('workspace_executor', 'b513ac37-f941-48a6-ba28-3ac3a1305990',
  'select 1 from workspace_private.require_owner()')->>'sqlstate', '42501', 'WS-T-02-04 same subject denied after revocation');

delete from workspace_private.owner_binding;
select is(tap.as_role('workspace_executor', 'b513ac37-f941-48a6-ba28-3ac3a1305990',
  'select 1 from workspace_private.require_owner()')->>'sqlstate', '42501', 'WS-T-02-04 unbound environment denies access');
select * from finish();
rollback;
