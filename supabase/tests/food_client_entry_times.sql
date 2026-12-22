-- food_client_entry_times and `eatenAt` of food_get_client_day (Task 905; F-036 Optional time on a food entry;
-- ADR-036), migration 20261231093700. Synthetic accounts only: c3 shares nutrition with trainer T, c2 does not.
begin;
\ir _helpers.psql
\ir _coaching_fixture.psql
select plan(17);

select tap.call(c.id, 'select public.food_save_meal_slots(gen_random_uuid(), ''{}''::jsonb)')
  from (values (:c2::uuid), (:c3::uuid)) c(id);
-- c2 and c3: a time and a meal on the manual entry of 8 Dec. c3 also: a deleted entry and another date with a time.
insert into public.food_entry_details (entry_id, client_id, meal_slot_id, eaten_at)
select e.id, e.client_id, (select s.id from public.food_meal_slots s where s.client_id = e.client_id and s.position = 1),
       '2026-12-08T06:05:00Z'
  from public.food_entries e
 where e.client_id in (:c2, :c3) and e.route = 'manual' and e.journal_date = '2026-12-08';
create temp table e as select
  (select id from public.food_entries where client_id = :c3 and route = 'manual') as timed,
  (select id from public.food_entries where client_id = :c3 and route = 'energy_only') as plain;
insert into public.food_entries (id, client_id, route, food_name, label_energy_value, energy_unit, basis,
  whole_portion_confirmed, energy_value, journal_date, entry_zone, created_operation_id, deleted_at)
select d.id, :c3, 'energy_only', 'X', 1, 'kcal', 'whole_portion', true, 1, d.day, 'Europe/Bucharest',
       gen_random_uuid(), d.del
  from (values ('7e905000-0000-4000-8000-000000000001'::uuid, date '2026-12-08', now()),
               ('7e905000-0000-4000-8000-000000000002'::uuid, date '2026-12-09', null)) d(id, day, del);
insert into public.food_entry_details (entry_id, client_id, eaten_at) values
  ('7e905000-0000-4000-8000-000000000001', :c3, '2026-12-08T07:00:00Z'),
  ('7e905000-0000-4000-8000-000000000002', :c3, '2026-12-09T07:00:00Z');

create function tap.times(p_sub uuid, p_client uuid) returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.food_client_entry_times(%L::uuid, %L::date)', p_client, '2026-12-08'));
$$;
create function tap.expected() returns jsonb language sql as $$
  select jsonb_build_object((select timed from e)::text, '2026-12-08T06:05:00+00:00');
$$;

select is(tap.as_role('anon', null, format('select public.food_client_entry_times(%L::uuid, ''2026-12-08'')', :c3))
  ->> 'sqlstate', '42501', 'T-020 anon cannot read entry times');
select is(tap.times(null, :c3), '{}'::jsonb, 'no actor reads nothing');
select is(tap.times(:t, :c3), tap.expected(),
  'a trainer with a shared grant reads the live timed entry of the date only: not the deleted one, the untimed one or another date');
select is(tap.times(:c3, :c3), tap.expected(), 'the owner reads the same');
select is(tap.times(:t, :c2), '{}'::jsonb, 'no nutrition grant reads nothing');
select is(tap.times(:t2, :c3), '{}'::jsonb, 'an unconnected trainer reads nothing');
select is(tap.times(:c4, :c3), '{}'::jsonb, 'another account reads nothing');

select is((select x ->> 'eatenAt' from jsonb_array_elements(tap.food(:t, :c3)) x
  where x ->> 'id' = (select timed::text from e)), '2026-12-08T06:05:00+00:00', 'the trainer''s day holds the time');
select ok((select not x ? 'eatenAt' from jsonb_array_elements(tap.food(:t, :c3)) x
  where x ->> 'id' = (select plain::text from e)), 'an entry without a time has no eatenAt key');
select is(jsonb_array_length(tap.food(:t, :c3)), 2, 'a deleted entry is left out of the day');
select ok(tap.food(:t, :c3)::text !~ 'mealSlotId|mealLabel|7e905000', 'the day holds no meal and no deleted entry');
select is(tap.food(:t, :c2), '[]'::jsonb, 'without a grant the day is empty');
select is(tap.call(:t, 'select count(*) from public.food_entry_details'), '0', 'T-010 the detail rows stay owner-only');

-- Revoking nutrition takes effect on the next request.
select is(tap.call(:c3, format('select public.consent_change_grant(gen_random_uuid(), %L::uuid, ''nutrition'',
  ''not_shared'', 1)', :r3)) #>> '{ok}', 'true', 'precondition: nutrition is revoked');
select is(tap.times(:t, :c3), '{}'::jsonb, 'a revoked grant reads no time');
select is(tap.food(:t, :c3), '[]'::jsonb, 'and no day');
select is(tap.times(:c3, :c3), tap.expected(), 'the owner still reads hers');

select * from finish();
rollback;
