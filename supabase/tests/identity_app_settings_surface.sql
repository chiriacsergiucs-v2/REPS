-- The `outline` surface (Task 915, migration 20261231140200) and the column grant that hides `updated_by` (audit P2-19,
-- migration 20261231126300). Synthetic accounts only (FX-01).
begin;
\ir _helpers.psql
select plan(8);

select tap.new_account('e9150000-0000-4000-8000-0000000000a1', 'surface-admin@example.test');
insert into private.admins (account_id) values ('e9150000-0000-4000-8000-0000000000a1');
create function tap.setv(p_value text) returns jsonb language sql as $$
  select tap.as_role('authenticated', 'e9150000-0000-4000-8000-0000000000a1', format(
    'select public.admin_set_app_setting(gen_random_uuid(), ''default_surface'', %L, %L::int)', p_value,
    (select revision from public.identity_app_settings where key = 'default_surface'))) -> 'value' $$;

select is((select value from public.identity_app_settings where key = 'default_surface'), 'solid',
  'the untouched default is solid (ADR-062, migration 20270101000100)');
select is(tap.setv('glass') #>> '{value,value}', 'glass', 'control: the admin changes the surface');
select is(tap.setv('outline') #>> '{value,value}', 'outline', 'admin_set_app_setting accepts outline');
select is(tap.setv('neon') #>> '{error,code}', 'not_allowed', 'and still refuses another value');
select ok(not has_column_privilege('authenticated', 'public.identity_app_settings', 'updated_by', 'SELECT'),
  'P2-19 authenticated holds no select grant on updated_by');
select is(tap.as_role('authenticated', 'e9150000-0000-4000-8000-0000000000a1',
  'select to_jsonb(updated_by) from public.identity_app_settings limit 1') ->> 'sqlstate', '42501',
  'P2-19 selecting updated_by is refused, even for an admin');
select is(tap.as_role('authenticated', 'e9150000-0000-4000-8000-0000000000a1',
  'select to_jsonb(count(*)) from (select key, value, revision, updated_at from public.identity_app_settings) s')
  #>> '{value}', '3', 'the granted columns are read');
select ok(not has_table_privilege('anon', 'public.identity_app_settings', 'SELECT'), 'anon holds no table grant');

select * from finish();
rollback;
