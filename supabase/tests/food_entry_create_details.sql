-- `mealSlotId` and `eatenAt` of food_save_entry and food_replace_energy_only (Tasks 202, 204; ADR-036; F-036 Optional
-- time on a food entry), migration 20261231093500. Synthetic accounts only.
begin;
\ir _helpers.psql
\ir _coaching_fixture.psql
select plan(27);

select tap.call(:c3, 'select public.food_save_meal_slots(gen_random_uuid(), ''{}''::jsonb)');
select tap.call(:c4, 'select public.food_save_meal_slots(gen_random_uuid(), ''{}''::jsonb)');
create temp table s as select
  (select id from public.food_meal_slots where client_id = :c3 and label = 'Mic dejun') as a,
  (select id from public.food_meal_slots where client_id = :c3 and label = 'Prânz') as b,
  (select id from public.food_meal_slots where client_id = :c4 and label = 'Mic dejun') as theirs;

create function tap.manual(p_extra jsonb default '{}') returns jsonb language sql as $$
  select jsonb_build_object('route', 'manual', 'foodName', 'Iaurt natural', 'labelEnergyValue', '60', 'energyUnit', 'kcal',
    'basis', 'per_100_g', 'portionQuantity', '150', 'journalDate', '2026-12-10', 'entryZone', 'Europe/Bucharest')
    || p_extra;
$$;
create function tap.energy(p_extra jsonb default '{}') returns jsonb language sql as $$
  select jsonb_build_object('route', 'energy_only', 'foodName', 'Gustare', 'labelEnergyValue', '500',
    'energyUnit', 'kcal', 'basis', 'whole_portion', 'wholePortionConfirmed', true, 'journalDate', '2026-12-10',
    'entryZone', 'Europe/Bucharest') || p_extra;
$$;
create function tap.save(p_entry jsonb) returns jsonb language sql as $$
  select tap.call('7e000000-0000-4000-8000-0000000000c3',
    format('select public.food_save_entry(gen_random_uuid(), %L::jsonb)', p_entry));
$$;
create function tap.replace(p_id uuid, p_entry jsonb) returns jsonb language sql as $$
  select tap.call('7e000000-0000-4000-8000-0000000000c3',
    format('select public.food_replace_energy_only(gen_random_uuid(), %L::uuid, 1, %L::jsonb)', p_id, p_entry));
$$;
create function tap.detail(p_id uuid) returns jsonb language sql as $$
  select (select jsonb_build_object('slot', meal_slot_id, 'at', eaten_at) from public.food_entry_details
    where entry_id = p_id);
$$;
create function tap.counts() returns text language sql as $$
  select (select count(*) from public.food_entries) || '/' || (select count(*) from public.food_entry_details)
    || '/' || tap.events('food_entry_created');
$$;

-- food_save_entry.
create temp table n as select tap.counts() as before;
create temp table plain as select tap.save(tap.manual()) r;
select is(tap.detail((select (r #>> '{value,id}')::uuid from plain)), null::jsonb, 'a save without the keys has no detail row');
create temp table both_keys as select tap.save(tap.manual(jsonb_build_object('mealSlotId', (select a from s),
  'eatenAt', '2026-12-10T08:30:00+02:00'))) r;
select is((select r #>> '{value,mealSlotId}' from both_keys), (select a::text from s), 'the save answers the meal');
select is(tap.detail((select (r #>> '{value,id}')::uuid from both_keys)),
  jsonb_build_object('slot', (select a from s), 'at', '2026-12-10T06:30:00+00:00'), 'and stores the meal and the instant');
create temp table time_only as select tap.save(tap.manual('{"eatenAt": "2026-12-10T12:00Z"}')) r;
select is(tap.detail((select (r #>> '{value,id}')::uuid from time_only)),
  '{"slot": null, "at": "2026-12-10T12:00:00+00:00"}'::jsonb, 'a time alone is stored');

update n set before = tap.counts();
select is(tap.save(tap.manual(jsonb_build_object('mealSlotId', (select theirs from s)))) #> '{error}',
  '{"kind": "invalid", "field": "mealSlotId", "code": "unknown"}'::jsonb, 'another owner''s slot is refused on save');
select is(tap.save(tap.manual(jsonb_build_object('mealSlotId', gen_random_uuid()))) #>> '{error,code}', 'unknown',
  'a random slot is refused on save');
select is(tap.save(tap.manual(jsonb_build_object('eatenAt', v.x))) #> '{error}',
  '{"kind": "invalid", "field": "eatenAt", "code": "bad_time"}'::jsonb, 'save refuses eatenAt ' || v.x)
from (values ('noon'), ('2026-12-10T08:30'), ('2026-13-40T08:30Z'), ('2026-12-10T25:00Z')) v(x);
select is(tap.counts(), (select before from n), 'refused saves stored no entry, detail or event');

-- food_replace_energy_only: each case replaces its own energy-only entry that has a meal and a time.
create function tap.seeded() returns uuid language sql as $$
  select (tap.save(tap.energy(jsonb_build_object('mealSlotId', (select a from s),
    'eatenAt', '2026-12-10T08:30:00Z'))) #>> '{value,id}')::uuid;
$$;
create temp table k as select tap.seeded() as keep, tap.seeded() as override, tap.seeded() as clear,
  tap.seeded() as refuse, tap.seeded() as gone;

create temp table rk as select tap.replace((select keep from k), tap.manual()) r;
select is(tap.detail((select (r #>> '{value,replacement,id}')::uuid from rk)),
  jsonb_build_object('slot', (select a from s), 'at', '2026-12-10T08:30:00+00:00'),
  'a replace without the keys keeps the meal and the time');
select is((select r #>> '{value,replacement,mealSlotId}' from rk), (select a::text from s), 'and answers the kept meal');
create temp table ro as select tap.replace((select override from k), tap.manual(jsonb_build_object(
  'mealSlotId', (select b from s), 'eatenAt', '2026-12-10T13:00:00Z'))) r;
select is(tap.detail((select (r #>> '{value,replacement,id}')::uuid from ro)),
  jsonb_build_object('slot', (select b from s), 'at', '2026-12-10T13:00:00+00:00'), 'sent keys replace the kept ones');
create temp table rc as select tap.replace((select clear from k),
  tap.manual('{"mealSlotId": null, "eatenAt": null}')) r;
select is((select r #>> '{ok}' from rc), 'true', 'a replace with null keys succeeds');
select is(tap.detail((select (r #>> '{value,replacement,id}')::uuid from rc)), null::jsonb, 'and null clears both');

update n set before = tap.counts();
select is(tap.replace((select refuse from k), tap.manual(jsonb_build_object('mealSlotId', (select theirs from s))))
  #> '{error}', '{"kind": "invalid", "field": "mealSlotId", "code": "unknown"}'::jsonb,
  'another owner''s slot is refused on replace');
select is(tap.replace((select refuse from k), tap.manual(jsonb_build_object('mealSlotId', gen_random_uuid())))
  #>> '{error,code}', 'unknown', 'a random slot is refused on replace');
select is(tap.replace((select refuse from k), tap.manual(jsonb_build_object('eatenAt', v.x))) #> '{error}',
  '{"kind": "invalid", "field": "eatenAt", "code": "bad_time"}'::jsonb, 'replace refuses eatenAt ' || v.x)
from (values ('noon'), ('2026-12-10T08:30'), ('2026-13-40T08:30Z'), ('2026-12-10T25:00Z')) v(x);
select is(tap.counts(), (select before from n), 'refused replaces stored no entry, detail or event');
select is((select jsonb_build_object('rev', revision, 'live', deleted_at is null, 'by', replaced_by)
  from public.food_entries where id = (select refuse from k)), '{"rev": 1, "live": true, "by": null}'::jsonb,
  'and the entry to replace is untouched');

-- The inherited meal of a slot deleted before the replace is dropped; the time stays.
select is(tap.call(:c3, format('select public.food_save_meal_slots(gen_random_uuid(), %L::jsonb)',
  jsonb_build_object('baseRevision', 1, 'slots',
    jsonb_build_array(jsonb_build_object('id', (select b from s), 'label', 'Prânz'))))) #>> '{ok}', 'true',
  'precondition: the meal of the entry to replace is deleted');
create temp table rg as select tap.replace((select gone from k), tap.manual()) r;
select is((select r #>> '{ok}' from rg), 'true', 'the replace succeeds');
select is(tap.detail((select (r #>> '{value,replacement,id}')::uuid from rg)),
  '{"slot": null, "at": "2026-12-10T08:30:00+00:00"}'::jsonb, 'with the time and no meal');

select * from finish();
rollback;
