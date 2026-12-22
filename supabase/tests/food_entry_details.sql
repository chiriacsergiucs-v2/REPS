-- food_entry_details and the widened food_revise_entry (Task 202; ADR-036 points 3 to 6; F-103 Meal category
-- reassignment and entry timestamps), migration 20261231093000. Synthetic accounts only: c3 shares nutrition with T.
begin;
\ir _helpers.psql
\ir _coaching_fixture.psql
select plan(27);

create function tap.slots(p_sub uuid) returns uuid language sql as $$
  select (tap.call(p_sub, 'select public.food_save_meal_slots(gen_random_uuid(), ''{}''::jsonb)')
    #>> '{value,slots,0,id}')::uuid;
$$;
create temp table s as select tap.slots(:c3) as mine, tap.slots(:c4) as theirs;
create temp table e as select id from public.food_entries
  where client_id = :c3 and route = 'manual' and journal_date = '2026-12-08';
create function tap.body(p_date text default '2026-12-08') returns jsonb language sql as $$
  select jsonb_build_object('route', 'manual', 'foodName', 'Iaurt natural', 'labelEnergyValue', '60', 'energyUnit', 'kcal',
    'basis', 'per_100_g', 'portionQuantity', '150', 'journalDate', p_date, 'entryZone', 'Europe/Bucharest');
$$;
create function tap.revise(p_sub uuid, p_base int, p_body jsonb) returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.food_revise_entry(gen_random_uuid(), %L::uuid, %s, %L::jsonb)',
    (select id from e), p_base, p_body));
$$;
create function tap.detail() returns jsonb language sql as $$
  select coalesce((select jsonb_build_object('slot', meal_slot_id, 'at', eaten_at) from public.food_entry_details
    where entry_id = (select id from e)), 'null'::jsonb)
$$;
create function tap.totals(p_date text) returns text language sql as $$
  select coalesce(string_agg(energy_unit || ':' || trim_scale(t), ',' order by energy_unit), '') from
    (select energy_unit, sum(energy_value) t from public.food_entries
      where client_id = '7e000000-0000-4000-8000-0000000000c3' and journal_date = p_date::date and deleted_at is null
      group by energy_unit) x
$$;

-- Old entries stay valid with no detail row.
select is(tap.detail(), 'null'::jsonb, 'an old entry has no detail row');
select is(tap.revise(:c3, 1, tap.body()) #>> '{ok}', 'true', 'and revises without the new keys');
select is(tap.detail(), 'null'::jsonb, 'which creates none');

-- Set, keep, refuse, clear.
create temp table r1 as select tap.revise(:c3, 2, tap.body() || jsonb_build_object('mealSlotId', (select mine from s),
  'eatenAt', '2026-12-08T08:30:00+02:00')) r;
select is((select r #>> '{value,mealSlotId}' from r1), (select mine::text from s), 'the revise sets the slot');
select is((select eaten_at from public.food_entry_details where entry_id = (select id from e)),
  '2026-12-08 06:30+00'::timestamptz, 'and the instant with its offset');
select is(tap.revise(:c3, 3, tap.body()) #>> '{value,mealSlotId}', (select mine::text from s),
  'a revise without the keys keeps them');
select is(tap.revise(:c3, 4, tap.body() || jsonb_build_object('mealSlotId', (select theirs from s))) #> '{error}',
  '{"kind": "invalid", "field": "mealSlotId", "code": "unknown"}'::jsonb, 'another owner''s slot is refused');
select is(tap.revise(:c3, 4, tap.body() || jsonb_build_object('eatenAt', b.v)) #> '{error}',
  '{"kind": "invalid", "field": "eatenAt", "code": "bad_time"}'::jsonb, 'eatenAt ' || b.v || ' is refused')
from (values ('noon'), ('2026-12-08T08:30'), ('2026-13-40T08:30Z'), ('2026-12-08T25:00Z')) b(v);
select is((select revision from public.food_entries where id = (select id from e)), 4, 'refusals changed nothing');

-- A slot-only change keeps the day totals.
create temp table before as select tap.totals('2026-12-08') as t;
select tap.revise(:c3, 4, tap.body() || '{"eatenAt": null}');
select is(tap.detail() ->> 'at', null, 'null clears the time');
select is(tap.detail() ->> 'slot', (select mine::text from s), 'and keeps the slot');
select is(tap.totals('2026-12-08'), (select t from before), 'a detail change keeps the day totals');

-- Trainer and others read no detail row and no detail in the client day.
select is(tap.call(:t, 'select count(*) from public.food_entry_details'), '0', 'T-010 a trainer with a grant reads no detail');
select is(tap.food(:t, :c3) @> format('[{"id": "%s"}]', (select id from e))::jsonb, true,
  'precondition: the trainer reads the entry itself');
select ok(tap.food(:t, :c3)::text !~ 'mealSlotId|eatenAt', 'the trainer''s day holds no slot or time');
select is(tap.call(:c4, 'select count(*) from public.food_entry_details'), '0', 'another account reads none');
select is(tap.as_role('anon', null, 'select count(*) from public.food_entry_details')->>'sqlstate', '42501',
  'T-020 anon reads none');
select is((select count(*) from unnest(array['insert into public.food_entry_details default values',
    'update public.food_entry_details set eaten_at = null', 'delete from public.food_entry_details']) q
  where tap.as_role('authenticated', :c3, q)->>'sqlstate' = '42501'), 3::bigint, 'T-018 direct writes are refused');
select throws_ok(format($q$ update public.food_entry_details set meal_slot_id = %L where entry_id = %L $q$,
  (select theirs from s), (select id from e)), '23503', null, 'the foreign key refuses another owner''s slot');

-- Deleting a used slot clears only the slot.
select tap.revise(:c3, 5, tap.body() || '{"eatenAt": "2026-12-08T09:00:00Z"}');
select is(tap.call(:c3, 'select public.food_save_meal_slots(gen_random_uuid(),
  ''{"baseRevision": 1, "slots": [{"label": "Una"}]}''::jsonb)') #>> '{ok}', 'true', 'precondition: the slot is deleted');
select is(tap.detail(), '{"slot": null, "at": "2026-12-08T09:00:00+00:00"}'::jsonb,
  'only the slot is cleared, the time stays');
select is(tap.totals('2026-12-08'), (select t from before), 'and the totals stay');

-- A date correction moves the contribution once.
select is(tap.revise(:c3, 6, tap.body('2026-12-09')) #>> '{ok}', 'true', 'the date is corrected');
select is(tap.totals('2026-12-08') || ' | ' || tap.totals('2026-12-09'), 'kJ:375 | kcal:90',
  'the contribution leaves the old day and appears once on the new one');

select * from finish();
rollback;
