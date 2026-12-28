-- Audit 2026-12-28, migrations 20261231300000 (non-finite dates refused) and 20261231310000 (stored permissions rebuilt,
-- expired invitations dropped, actor index). Synthetic accounts only.
begin;
\ir _helpers.psql
select plan(12);

select tap.new_account('a2800000-0000-4000-8000-0000000000a1', 'audit-guardian@example.test');
\set g '''a2800000-0000-4000-8000-0000000000a1'''

create function tap.call(p_sub uuid, p_sql text) returns jsonb language sql as $$
  select tap.as_role('authenticated', p_sub, p_sql) -> 'value' $$;

select is(tap.call(:g, format('select public.food_set_day_reviewed(gen_random_uuid(), %L::date)', d))
    #>> '{error,field}', 'journalDate', 'day review refuses ' || d)
  from unnest(array['infinity', '-infinity']) d;
select is(tap.call(:g, format('select public.food_log_saved_meal(gen_random_uuid(), gen_random_uuid(), %L::date, %L)',
    d, 'Europe/Bucharest')) #>> '{error,kind}', 'invalid', 'saved meal log refuses ' || d)
  from unnest(array['infinity', '-infinity']) d;
select is(tap.call(:g, format(
    'select public.food_repeat_entry(gen_random_uuid(), gen_random_uuid(), array[%L, %L]::date[])',
    '2026-12-01', d)) #>> '{error,field}', 'dates', 'repeat refuses ' || d || ' among good dates')
  from unnest(array['infinity', '-infinity']) d;
select is((select count(*) from public.food_day_reviews where client_id = :g), 0::bigint, 'and writes nothing');
select is((select count(*) from pg_constraint where conname like '%\_finite' and convalidated), 5::bigint,
  'the five finite-date checks are validated');
select has_index('public', 'platform_operations', 'platform_operations_actor_id', 'the actor key is indexed');

create temp table c as select tap.call(:g,
  'select public.consent_create_circle(gen_random_uuid(), ''mama'')') r;
select r #>> '{value,circleId}' as circle from c \gset
create temp table i as select tap.call(:g, format(
  'select public.consent_invite_member(gen_random_uuid(), %L::uuid, %L, %L::jsonb)', :'circle', 'bona',
  '[{"category":"feeding","canWrite":true,"extra":"x"}]')) r;
select is((select r ->> 'ok' from i), 'true', 'an invitation with an extra key is accepted');
select is((select permissions from public.consent_circle_invitations where circle_id = :'circle'),
  '[{"category":"feeding","canWrite":true}]'::jsonb, 'only category and canWrite are stored');

update public.consent_circle_invitations set expires_at = now() - interval '1 day' where circle_id = :'circle';
select tap.call(:g, format(
  'select public.consent_invite_member(gen_random_uuid(), %L::uuid, %L, %L::jsonb)', :'circle', 'bunica',
  '[{"category":"feeding","canWrite":false}]'));
select is((select count(*) from public.consent_circle_invitations where circle_id = :'circle'), 1::bigint,
  'the expired invitation is dropped on the next invite');

select * from finish();
rollback;
