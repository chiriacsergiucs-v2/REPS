-- Admin role and app settings (Task 694; ADR-031, C-ID-10, C-ID-12), migrations 20261221000100 and 20261221000200.
-- A non-admin and an anonymous caller are refused and no receipt is written; an admin write bumps the revision and
-- writes one audit row; the same operation id replays; a stale revision answers the current setting; a bad key or value
-- is `invalid`; an unchanged value writes no audit row; API roles execute nothing of `private.is_admin`, read no
-- `private.admins` and update no `identity_app_settings` row directly; an admin reads no journal row without consent
-- (ADR-031 point 5). Synthetic accounts only (FX-01).
begin;
\ir _helpers.psql
select plan(45);

select tap.new_account('b6940000-0000-4000-8000-0000000000a1', 'admin-adm@example.test');
select tap.new_account('b6940000-0000-4000-8000-0000000000a2', 'admin-user@example.test');
select tap.new_account('b6940000-0000-4000-8000-0000000000a3', 'admin-client@example.test');
\set adm '''b6940000-0000-4000-8000-0000000000a1'''
\set usr '''b6940000-0000-4000-8000-0000000000a2'''
\set cli '''b6940000-0000-4000-8000-0000000000a3'''
-- The operator's statement: an admin is added outside the app (ADR-031 point 1).
insert into private.admins (account_id) values ('b6940000-0000-4000-8000-0000000000a1');

create function tap.setv(p_sub uuid, p_op uuid, p_key text, p_value text, p_base int) returns jsonb language sql as $$
  select tap.as_role('authenticated', p_sub, format('select public.admin_set_app_setting(%L::uuid, %L, %L, %L::int)',
    p_op, p_key, p_value, p_base));
$$;
create function tap.rev(p_key text) returns int language sql as $$
  select revision from public.identity_app_settings where key = p_key $$;
create function tap.val(p_key text) returns text language sql as $$
  select value from public.identity_app_settings where key = p_key $$;
create function tap.audit() returns bigint language sql as $$ select count(*) from private.app_settings_audit $$;
create function tap.receipts(p_op uuid) returns bigint language sql as $$
  select count(*) from public.platform_operations where operation_id = p_op $$;

-- Seeded settings and the identity read (C-ID-10).
select is((select count(*) from public.identity_app_settings), 3::bigint, 'the three seeded settings exist');
select is(tap.as_role('authenticated', 'b6940000-0000-4000-8000-0000000000a1', 'select public.identity_is_admin()')
          #>> '{value,value,isAdmin}', 'true', 'C-ID-10 an admin reads isAdmin true');
select is(tap.as_role('authenticated', 'b6940000-0000-4000-8000-0000000000a2', 'select public.identity_is_admin()')
          #>> '{value,value,isAdmin}', 'false', 'C-ID-10 an account with no row reads isAdmin false');
select is(tap.as_role('authenticated', null, 'select public.identity_is_admin()') #>> '{value,error,kind}',
  'unauthenticated', 'C-ID-10 a call without a signed-in actor is refused');

-- Non-admin and anonymous writes: denied, no receipt, nothing changed.
select is(tap.setv(:usr, 'b6940000-0000-4000-8000-000000000001', 'default_mode', 'dark', 1) #>> '{value,error,kind}',
  'denied', 'C-ID-12 a non-admin write answers denied');
select is(tap.receipts('b6940000-0000-4000-8000-000000000001'), 0::bigint, 'C-ID-12 the denied write left no receipt');
select is(tap.setv(null, 'b6940000-0000-4000-8000-000000000002', 'default_mode', 'dark', 1) #>> '{value,error,kind}',
  'unauthenticated', 'C-ID-12 a write without a signed-in actor is refused');
select is(tap.receipts('b6940000-0000-4000-8000-000000000002'), 0::bigint, 'C-ID-12 the unauthenticated write left no receipt');
select is(tap.as_role('anon', null, $$ select public.admin_set_app_setting(
  'b6940000-0000-4000-8000-000000000003', 'default_mode', 'dark', 1) $$) ->> 'sqlstate', '42501',
  'C-ID-12 the anonymous role cannot execute admin_set_app_setting');
select is(tap.receipts('b6940000-0000-4000-8000-000000000003'), 0::bigint, 'C-ID-12 the anonymous call left no receipt');
select is(jsonb_build_array(tap.val('default_mode'), tap.rev('default_mode'), tap.audit()), '["system", 1, 0]'::jsonb,
  'C-ID-12 the refused writes changed no value, no revision and no audit row');

-- Admin write: revision bump, one audit row.
select is(tap.setv(:adm, 'b6940000-0000-4000-8000-000000000010', 'default_mode', 'dark', 1) #> '{value,value}',
  '{"key": "default_mode", "value": "dark", "revision": 2}'::jsonb, 'C-ID-12 an admin write answers the new setting at revision 2');
select is(jsonb_build_array(tap.val('default_mode'), tap.rev('default_mode')), '["dark", 2]'::jsonb, 'C-ID-12 the setting holds the new value and revision');
select is((select updated_by from public.identity_app_settings where key = 'default_mode'),
  'b6940000-0000-4000-8000-0000000000a1'::uuid, 'C-ID-12 updated_by names the admin');
select is(tap.audit(), 1::bigint, 'C-ID-12 the write stored one audit row');
select is((select jsonb_build_object('key', key, 'old', old_value, 'new', new_value, 'actor', actor_id)
           from private.app_settings_audit),
  '{"key": "default_mode", "old": "system", "new": "dark", "actor": "b6940000-0000-4000-8000-0000000000a1"}'::jsonb,
  'C-ID-12 the audit row holds key, old value, new value and the actor');

-- Same operation id: replay, then conflict.
select is(tap.setv(:adm, 'b6940000-0000-4000-8000-000000000010', 'default_mode', 'dark', 1) #> '{value,value}',
  '{"key": "default_mode", "value": "dark", "revision": 2}'::jsonb, 'C-ID-12 the same operation id replays the first answer');
select is(jsonb_build_array(tap.rev('default_mode'), tap.audit()), '[2, 1]'::jsonb, 'C-ID-12 the replay added no revision and no audit row');
select is(tap.setv(:adm, 'b6940000-0000-4000-8000-000000000010', 'default_mode', 'light', 1) #>> '{value,error,kind}',
  'operation_conflict', 'C-ID-12 the same id with another value is operation_conflict');

-- Stale base revision: the current setting is returned, nothing is stored.
select is(tap.setv(:adm, 'b6940000-0000-4000-8000-000000000011', 'default_mode', 'light', 1) #> '{value,error}',
  '{"kind": "stale_revision", "currentRevision": 2, "current": {"key": "default_mode", "value": "dark", "revision": 2}}'::jsonb,
  'C-ID-12 a stale base revision answers stale_revision with the current setting');
select is(jsonb_build_array(tap.val('default_mode'), tap.rev('default_mode'), tap.audit()), '["dark", 2, 1]'::jsonb,
  'C-ID-12 the stale write stored nothing');

-- Typed refusals store nothing.
select is(tap.setv(:adm, 'b6940000-0000-4000-8000-000000000020', 'theme_colour', 'dark', 1) #> '{value,error}',
  '{"kind": "invalid", "field": "key", "code": "unknown_key"}'::jsonb, 'C-ID-12 an unknown key is invalid');
select is(tap.setv(:adm, 'b6940000-0000-4000-8000-000000000021', 'default_mode', 'neon', 2) #> '{value,error}',
  '{"kind": "invalid", "field": "value", "code": "not_allowed"}'::jsonb, 'C-ID-12 a value outside the key''s set is invalid');
select is(tap.setv(:adm, 'b6940000-0000-4000-8000-000000000022', 'glass_allowed', 'dark', 1) #> '{value,error}',
  '{"kind": "invalid", "field": "value", "code": "not_allowed"}'::jsonb, 'C-ID-12 a value of another key''s set is invalid');
select is(tap.setv(:adm, 'b6940000-0000-4000-8000-000000000023', 'default_mode', null, 2) #> '{value,error}',
  '{"kind": "invalid", "field": "value", "code": "not_allowed"}'::jsonb, 'C-ID-12 a null value is invalid');
select is(tap.setv(:adm, 'b6940000-0000-4000-8000-000000000024', 'default_mode', 'light', null) #> '{value,error}',
  '{"kind": "invalid", "field": "baseRevision", "code": "required"}'::jsonb, 'C-ID-12 a missing base revision is invalid');
select is(tap.setv(:adm, null, 'default_mode', 'light', 2) #> '{value,error}',
  '{"kind": "invalid", "field": "operationId", "code": "required"}'::jsonb, 'C-ID-12 a missing operation id is invalid');
select is(jsonb_build_array(tap.val('default_mode'), tap.rev('default_mode'), tap.val('glass_allowed'), tap.audit()),
  '["dark", 2, "true", 1]'::jsonb, 'C-ID-12 the invalid writes stored no value and no audit row');

-- Unchanged value: answers the current setting, no new revision and no audit row.
select is(tap.setv(:adm, 'b6940000-0000-4000-8000-000000000030', 'default_mode', 'dark', 2) #> '{value,value}',
  '{"key": "default_mode", "value": "dark", "revision": 2}'::jsonb, 'C-ID-12 an unchanged value answers the current setting');
select is(jsonb_build_array(tap.rev('default_mode'), tap.audit()), '[2, 1]'::jsonb, 'C-ID-12 the unchanged value added no revision and no audit row');
select is(tap.setv(:adm, 'b6940000-0000-4000-8000-000000000031', 'glass_allowed', 'false', 1) #> '{value,value}',
  '{"key": "glass_allowed", "value": "false", "revision": 2}'::jsonb, 'C-ID-12 a second key is written on its own revision');
select is(tap.audit(), 2::bigint, 'C-ID-12 the second change adds one audit row');

-- Reads and direct access of the API roles (QG-13).
select is(tap.as_role('authenticated', 'b6940000-0000-4000-8000-0000000000a2',
  'select to_jsonb(count(*)) from public.identity_app_settings') #>> '{value}', '3', 'a signed-in non-admin reads the three settings');
select is(tap.as_role('anon', null, 'select to_jsonb(count(*)) from public.identity_app_settings') ->> 'sqlstate', '42501',
  'anon reads no setting');
select ok(not exists (select 1 from unnest(array['anon', 'authenticated']) r
    where has_table_privilege(r, 'public.identity_app_settings', 'INSERT, UPDATE, DELETE, TRUNCATE')),
  'API roles hold no write grant on identity_app_settings');
select is(tap.as_role('authenticated', 'b6940000-0000-4000-8000-0000000000a1', $$
  with u as (update public.identity_app_settings set value = 'solid' where key = 'default_surface' returning 1)
  select to_jsonb(count(*)) from u $$) ->> 'sqlstate', '42501', 'even an admin cannot update identity_app_settings directly');
select is(tap.val('default_surface'), 'outline', 'the direct update changed nothing');
select ok(not exists (select 1 from unnest(array['anon', 'authenticated']) r
    where has_function_privilege(r, 'private.is_admin()', 'execute')),
  'API roles cannot execute private.is_admin');
select ok(not exists (select 1 from unnest(array['anon', 'authenticated']) r
    where has_table_privilege(r, 'private.admins', 'SELECT, INSERT, UPDATE, DELETE, TRUNCATE')),
  'API roles hold no grant on private.admins');
select is(tap.as_role('authenticated', 'b6940000-0000-4000-8000-0000000000a1', 'select to_jsonb(count(*)) from private.admins')
          ->> 'sqlstate', '42501', 'an admin cannot read private.admins through the API');
select is(tap.as_role('authenticated', 'b6940000-0000-4000-8000-0000000000a1',
  'select to_jsonb(count(*)) from private.app_settings_audit') ->> 'sqlstate', '42501', 'an admin cannot read the audit table through the API');

-- ADR-031 point 5: the admin role grants no journal read without consent.
insert into public.food_entries (client_id, route, label_energy_value, energy_unit, basis, energy_value, journal_date,
  entry_zone, created_operation_id, whole_portion_confirmed)
values ('b6940000-0000-4000-8000-0000000000a3', 'energy_only', 100, 'kcal', 'whole_portion', 100, '2026-12-07',
  'Europe/Bucharest', gen_random_uuid(), true);
insert into public.strength_sessions (id, client_id, session_date, entry_zone, source, revision, created_operation_id)
values (gen_random_uuid(), 'b6940000-0000-4000-8000-0000000000a3', '2026-12-07', 'Europe/Bucharest', 'logged', 1, gen_random_uuid());
select is(tap.as_role('authenticated', 'b6940000-0000-4000-8000-0000000000a3', 'select to_jsonb(count(*)) from public.food_entries')
          #>> '{value}', '1', 'control: the client reads her own food entry');
select is(tap.as_role('authenticated', 'b6940000-0000-4000-8000-0000000000a1', 'select to_jsonb(count(*)) from public.food_entries')
          #>> '{value}', '0', 'an admin reads no food entry of a client');
select is(tap.as_role('authenticated', 'b6940000-0000-4000-8000-0000000000a1', 'select to_jsonb(count(*)) from public.strength_sessions')
          #>> '{value}', '0', 'an admin reads no strength session of a client');
select is(tap.as_role('authenticated', 'b6940000-0000-4000-8000-0000000000a1',
  $$ select to_jsonb(private.can_read(auth.uid(), 'b6940000-0000-4000-8000-0000000000a3'::uuid, 'nutrition', null)) $$)
  #>> '{value}', 'false', 'private.can_read answers false for an admin without a grant');

select * from finish();
rollback;
