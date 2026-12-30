-- body_delete_all_measurements (ADR-059), also after a consent withdrawal (ADR-028).
begin;
\ir _helpers.psql
\ir _coaching_fixture.psql
select plan(8);

create function tap.save_waist(p_sub uuid) returns jsonb language sql as $$
  select tap.call(p_sub, 'select public.body_save_measurement(gen_random_uuid(), null, null, ''{"kind": "waist",'
    ' "value": "80", "unit": "cm", "journalDate": "2026-12-28", "entryZone": "Europe/Bucharest"}''::jsonb)');
$$;
create function tap.wipe(p_sub uuid, p_op uuid) returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.body_delete_all_measurements(%L::uuid)', p_op));
$$;
create temp table made as select tap.save_waist(:c3) as a, tap.save_waist(:c4) as b;

select is(tap.as_role('anon', null, 'select public.body_delete_all_measurements(gen_random_uuid())')->>'sqlstate',
  '42501', 'T-020 anon does not call it');
select is(tap.wipe(null, gen_random_uuid()) #>> '{error,kind}', 'unauthenticated', 'a delete needs an actor');
update public.identity_health_consents set withdrawn_at = now() where account_id = :c3::uuid;
select is(tap.save_waist(:c3) #>> '{error,kind}', 'consent_required', 'the consent is withdrawn');

\set op '''7e590000-0000-4000-8000-000000000001'''
create temp table d1 as select tap.wipe(:c3, :op) r;
select is((select r from d1), '{"ok": true, "value": {"removed": 1}}'::jsonb, 'removed after withdrawal');
select is((select count(*) from public.body_measurement_entries where client_id = :c3), 0::bigint, 'none is left');
select is((select count(*) from public.body_measurement_entries where client_id = :c4), 1::bigint,
  'another account''s rows stay');
select is(tap.wipe(:c3, :op), (select r from d1), 'a replay answers the first result');
select is(tap.wipe(:c3, gen_random_uuid()) #>> '{value,removed}', '0', 'a second delete removes nothing');

select * from finish();
rollback;
