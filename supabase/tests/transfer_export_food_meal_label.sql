-- `mealLabel` of transfer_export_food (Task 204; C-TR-10; ADR-036), migration 20261231093600. Synthetic accounts only.
begin;
\ir _helpers.psql
\ir _coaching_fixture.psql
select plan(7);

select tap.call(:c3, 'select public.food_save_meal_slots(gen_random_uuid(), ''{}''::jsonb)');
create temp table s as select id from public.food_meal_slots where client_id = :c3 and label = 'Prânz';

create function tap.save(p_name text, p_extra jsonb) returns jsonb language sql as $$
  select tap.call('7e000000-0000-4000-8000-0000000000c3', format(
    'select public.food_save_entry(gen_random_uuid(), %L::jsonb)',
    jsonb_build_object('route', 'manual', 'foodName', p_name, 'labelEnergyValue', '60', 'energyUnit', 'kcal',
      'basis', 'per_100_g', 'portionQuantity', '150', 'journalDate', '2026-12-10', 'entryZone', 'Europe/Bucharest')
      || p_extra));
$$;
-- The exported meal and time of each entry of 10 Dec, by food name; a key that is absent stays absent.
create function tap.meals(p_sub uuid) returns jsonb language sql as $$
  select coalesce(jsonb_object_agg(e ->> 'foodName',
      (select coalesce(jsonb_object_agg(key, value), '{}') from jsonb_each(e) where key in ('mealLabel', 'eatenAt'))), '{}')
    from jsonb_array_elements(tap.call(p_sub,
      'select public.transfer_export_food(''2026-12-10'', ''2026-12-10'')') #> '{value,entries}') e;
$$;

select tap.save('cu masa', jsonb_build_object('mealSlotId', (select id from s), 'eatenAt', '2026-12-10T10:00:00Z'));
select tap.save('doar ora', '{"eatenAt": "2026-12-10T11:00:00Z"}');
select tap.save('fără', '{}');

select is(tap.meals(:c3) -> 'cu masa' ->> 'mealLabel', 'Prânz', 'an entry with a meal exports its label');
select is(tap.meals(:c3) -> 'doar ora', jsonb_build_object('eatenAt', tap.meals(:c3) #> '{doar ora,eatenAt}'),
  'an entry with only a time exports the time and no mealLabel');
select is(tap.meals(:c3) -> 'fără', '{}'::jsonb, 'an entry without details exports neither');
select is(tap.call(:t, 'select public.transfer_export_food(''2026-12-10'', ''2026-12-10'')') ->> 'ok', 'true',
  'precondition: the trainer''s own export succeeds');
select is(tap.meals(:t), '{}'::jsonb, 'T-010 a trainer with a nutrition grant exports none of the client''s meals');

select tap.call(:c3, format('select public.food_save_meal_slots(gen_random_uuid(), %L::jsonb)', jsonb_build_object(
  'baseRevision', 1, 'slots', jsonb_build_array(jsonb_build_object('id', (select id from s), 'label', 'Masa mare')))));
select is(tap.meals(:c3) -> 'cu masa' ->> 'mealLabel', 'Masa mare', 'the label is the slot''s current one');
select tap.call(:c3, 'select public.food_save_meal_slots(gen_random_uuid(),
  ''{"baseRevision": 2, "slots": [{"label": "Alta"}]}''::jsonb)');
select ok(not (tap.meals(:c3) -> 'cu masa') ? 'mealLabel', 'a deleted slot leaves no mealLabel');

select * from finish();
rollback;
