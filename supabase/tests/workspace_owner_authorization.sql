begin;
\ir _helpers.psql
select plan(8);
grant workspace_executor to postgres with set true;

select ok(not has_schema_privilege('anon', 'workspace_private', 'USAGE'), 'WS-T-02-01 anonymous schema access denied');
select ok(not has_schema_privilege('authenticated', 'workspace_private', 'USAGE'), 'WS-T-02-02 browser schema access denied');
select ok(not has_table_privilege('workspace_executor', 'workspace_private.owner_binding', 'UPDATE'),
  'WS-T-SEC-01 executor cannot mutate binding');
select ok(not has_schema_privilege('workspace_executor', 'public', 'CREATE'), 'WS-T-SEC-02 executor cannot create public objects');

select tap.new_account('b513ac37-f941-48a6-ba28-3ac3a1305990', 'ws-owner@example.test');
insert into workspace_private.owner_binding (subject) values ('b513ac37-f941-48a6-ba28-3ac3a1305990');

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
