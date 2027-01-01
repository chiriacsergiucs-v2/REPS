-- body_profiles (setup wizard, task W1), migration 20270101100000. Owner only, save needs health consent, the linked
-- trainer reads nothing, delete works after a withdrawal. Synthetic accounts only (FX-01).
begin;
\ir _helpers.psql
\ir _coaching_fixture.psql
select plan(21);

create function tap.save_profile(p_sub uuid, p_patch jsonb default '{}', p_op uuid default gen_random_uuid())
returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.body_save_profile(%L::uuid, %L::jsonb)', p_op, jsonb_build_object(
    'sex', 'female', 'ageYears', 30, 'heightCm', '170', 'weightKg', '65.5', 'activityFactor', '1.375') || p_patch));
$$;
create function tap.wipe(p_sub uuid) returns jsonb language sql as $$
  select tap.call(p_sub, 'select public.body_delete_all_profile(gen_random_uuid())');
$$;
create function tap.seen(p_sub uuid) returns text language sql as $$
  select tap.call(p_sub, 'select to_jsonb(count(*)) from public.body_profiles') #>> '{}';
$$;

select is(tap.as_role('anon', null, 'select public.body_save_profile(gen_random_uuid(), ''{}''::jsonb)')->>'sqlstate',
  '42501', 'T-020 anon does not save');
select is(tap.save_profile(null) #>> '{error,kind}', 'unauthenticated', 'a save needs an actor');
select is(tap.save_profile(:c4) #>> '{value,healthFlag}', 'true', 'a skipped screening is stored as yes');
select is(tap.save_profile(:c4, '{"healthFlag": false}') #>> '{value,revision}', '2', 'a second save replaces the row');
select is((select health_flag from public.body_profiles where client_id = :c4), false, 'with the new answer');
select is(tap.save_profile(:c4, '{"activityFactor": "1.4"}') #>> '{error,field}', 'activityFactor',
  'an unknown factor is refused');
select is(tap.save_profile(:c4, '{"weightKg": "0"}') #>> '{error,field}', 'weightKg', 'zero weight is refused');
select is(tap.save_profile(:c4, '{"heightCm": "17"}') #>> '{error,field}', 'heightCm', 'a height below the limit is refused');
select is(tap.save_profile(:c4, '{"ageYears": 121}') #>> '{error,field}', 'ageYears', 'an age above the limit is refused');
select is(tap.seen(:c4), '1', 'the owner reads their row');
select is(tap.seen(:c3), '0', 'another account does not');
select is(tap.seen(:t), '0', 'the linked trainer does not');
select is(tap.as_role('authenticated', :c4, 'update public.body_profiles set health_flag = false returning 1')
  ->> 'sqlstate', '42501', 'no direct write');

select is((select count(*) from public.body_weights where client_id = :c4::uuid), 1::bigint,
  'one dated weight per changed weight');
select is(tap.call(:t, 'select to_jsonb(count(*)) from public.body_weights') #>> '{}', '0',
  'the linked trainer reads no weight');

update public.identity_health_consents set withdrawn_at = now() where account_id = :c4::uuid;
select is(tap.save_profile(:c4) #>> '{error,kind}', 'consent_required', 'no consent, no save');
select is(tap.seen(:c4), '0', 'no consent, no read');
select is(tap.call(:c4, 'select public.transfer_export_journal()') #>> '{value,tables,body_profiles,0,weight_kg}', '65.5',
  'the journal export holds the profile, also after withdrawal');
select is(tap.wipe(:c4) #>> '{value,removed}', '1', 'delete works after withdrawal');
select is((select count(*) from public.platform_operations where actor_id = :c4::uuid
  and command = 'body_save_profile' and result ? 'value'), 0::bigint, 'no receipt keeps a value');

select is((select count(*) from public.body_weights where client_id = :c4::uuid), 0::bigint,
  'deleting the profile deletes the weights');
select * from finish();
rollback;
