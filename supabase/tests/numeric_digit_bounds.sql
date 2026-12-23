-- Digit bounds on typed numbers (QG-15, ADR-012): migration 20261231095500. Every numeric text input takes at most 20
-- whole and 20 fraction digits; a longer one answers the field's own typed error and stores nothing, 20 fraction digits
-- are stored exactly. Synthetic account only (FX-01).
begin;
\ir _helpers.psql
select plan(34);

select tap.new_account('e9550000-0000-4000-8000-0000000000a1', 'digits@example.test');
\set a '''e9550000-0000-4000-8000-0000000000a1'''
insert into public.strength_exercises (id, client_id, name, name_key)
values ('e9550000-0000-4000-8000-0000000000e1', :a, 'Genuflexiuni', 'genuflexiuni');

create function tap.cmd(p_fn text, p_in jsonb) returns jsonb language sql as $$
  select tap.as_role('authenticated', 'e9550000-0000-4000-8000-0000000000a1',
    format('select public.%I(gen_random_uuid(), %L::jsonb)', p_fn, p_in)) -> 'value';
$$;
-- "field/code" of a refusal; null for an accepted call.
create function tap.refusal(p_answer jsonb) returns text language sql as $$
  select (p_answer #>> '{error,field}') || '/' || (p_answer #>> '{error,code}') $$;
-- 21 whole digits, and 21 fraction digits.
create function tap.long_whole() returns text language sql as $$ select repeat('9', 21) $$;
create function tap.long_part() returns text language sql as $$ select '1.' || repeat('1', 21) $$;
create function tap.entry(p_patch jsonb) returns jsonb language sql as $$
  select jsonb_build_object('route', 'manual', 'foodName', 'Orez', 'labelEnergyValue', '60', 'energyUnit', 'kcal',
    'basis', 'per_100_g', 'portionQuantity', '100', 'journalDate', '2026-12-08', 'entryZone', 'Europe/Bucharest') || p_patch;
$$;
create function tap.pfood(p_patch jsonb) returns jsonb language sql as $$
  select jsonb_build_object('name', 'Orez', 'basis', 'per_100_g', 'energyUnit', 'kcal', 'energyValue', '1',
    'entryZone', 'Europe/Bucharest') || p_patch;
$$;
create function tap.goal(p_energy text, p_patch jsonb default '{}') returns jsonb language sql as $$
  select jsonb_build_object('energy', jsonb_build_object('value', p_energy, 'unit', 'kcal'),
    'effectiveFrom', '2026-12-08') || p_patch;
$$;
create function tap.target(p_amount text) returns jsonb language sql as $$
  select jsonb_build_object('nutrient', 'fibre', 'amount', p_amount, 'unit', 'g', 'effectiveFrom', '2026-12-08') $$;
create function tap.budget(p_kcal text) returns jsonb language sql as $$
  select jsonb_build_object('weekStart', '2026-12-07', 'energyKcal', p_kcal::numeric) $$;
create function tap.workout(p_load text) returns jsonb language sql as $$
  select jsonb_build_object('id', gen_random_uuid(), 'sessionDate', '2026-12-08', 'entryZone', 'Europe/Bucharest',
    'sets', jsonb_build_array(jsonb_build_object('id', gen_random_uuid(),
      'exerciseId', 'e9550000-0000-4000-8000-0000000000e1', 'position', 1, 'loadValue', p_load, 'loadUnit', 'kg',
      'reps', 5)));
$$;
create function tap.activity(p_patch jsonb) returns jsonb language sql as $$
  select jsonb_build_object('activities', jsonb_build_array(jsonb_build_object('source', 'Sursa', 'sourceRef', 'r1',
    'startedAt', '2026-12-07T08:00:00Z') || p_patch));
$$;
create function tap.batch(p_load text) returns jsonb language sql as $$
  select jsonb_build_object('fileFingerprint', repeat('ab', 32),
    'format', '{"delimiter": "semicolon", "dateOrder": "dmy", "decimalMark": "comma"}'::jsonb,
    'columnMapping', '{"date": 0, "exercise": 1, "load": 2, "unit": 3, "reps": 4}'::jsonb,
    'rows', '[{"rowNumber": 1, "fingerprint": "f1", "outcome": "imported", "sourceCells": ["c"]}]'::jsonb,
    'sessions', jsonb_build_array(jsonb_build_object('id', gen_random_uuid(), 'sessionDate', '2026-12-05',
      'entryZone', 'Europe/Bucharest', 'sets', jsonb_build_array(jsonb_build_object('id', gen_random_uuid(),
        'exerciseRef', 'e9550000-0000-4000-8000-0000000000e1', 'position', 1, 'loadValue', p_load, 'loadUnit', 'kg',
        'reps', 5, 'excludedFromComparison', true, 'rowNumber', 1)))));
$$;

select is(tap.refusal(tap.cmd(c.fn, c.body)), c.want, c.what)
from (values
  ('food_save_entry', tap.entry(jsonb_build_object('labelEnergyValue', tap.long_whole())),
    'labelEnergyValue/too_large', 'a label energy of 21 whole digits is too_large'),
  ('food_save_entry', tap.entry(jsonb_build_object('labelEnergyValue', tap.long_part())),
    'labelEnergyValue/required_non_negative', 'a label energy of 21 fraction digits is refused'),
  ('food_save_entry', tap.entry('{"labelEnergyValue": "1e5"}'),
    'labelEnergyValue/required_non_negative', 'a label energy with an exponent is refused'),
  ('food_save_entry', tap.entry('{"labelEnergyValue": null}'),
    'labelEnergyValue/required_non_negative', 'a missing label energy keeps its error'),
  ('food_save_entry', tap.entry(jsonb_build_object('portionQuantity', tap.long_whole())),
    'portionQuantity/positive', 'a portion of 21 whole digits is refused'),
  ('food_save_entry', tap.entry(jsonb_build_object('portionQuantity', tap.long_part())),
    'portionQuantity/positive', 'a portion of 21 fraction digits is refused'),
  ('food_save_entry', tap.entry('{"portionQuantity": "0"}'), 'portionQuantity/positive', 'a portion of 0 keeps its error'),
  ('food_save_entry', tap.entry(jsonb_build_object('proteinPerBasis', tap.long_part())),
    'macros/non_negative', 'a protein value of 21 fraction digits is refused'),
  ('food_save_entry', tap.entry(jsonb_build_object('fatPerBasis', tap.long_whole())),
    'macros/non_negative', 'a fat value of 21 whole digits is refused'),
  ('food_save_entry', tap.entry(jsonb_build_object('carbohydratePerBasis', tap.long_whole())),
    'macros/non_negative', 'a carbohydrate value of 21 whole digits is refused'),
  ('food_save_entry', tap.entry(jsonb_build_object('sodiumPerBasis', tap.long_whole())),
    'sodiumPerBasis/non_negative', 'a nutrient value of 21 whole digits names its field'),
  ('food_save_personal_food', tap.pfood(jsonb_build_object('energyValue', tap.long_whole())),
    'energyValue/required_non_negative', 'a personal food energy of 21 whole digits is refused'),
  ('food_save_personal_food', tap.pfood(jsonb_build_object('fatPerBasis', tap.long_part())),
    'fatPerBasis/non_negative', 'a personal food macro of 21 fraction digits is refused'),
  ('food_save_goal', tap.goal(tap.long_whole()), 'energy/required_positive', 'a goal of 21 whole digits is refused'),
  ('food_save_goal', tap.goal('2000', jsonb_build_object('proteinG', tap.long_part())),
    'proteinG/non_negative', 'a goal macro of 21 fraction digits is refused'),
  ('food_save_target', tap.target(tap.long_whole()), 'amount/required_positive', 'a target of 21 whole digits is refused'),
  ('food_save_target', tap.target(tap.long_part()), 'amount/required_positive', 'a target of 21 fraction digits is refused'),
  ('food_set_weekly_budget', tap.budget(tap.long_whole()), 'energyKcal/required', 'a budget of 21 whole digits is refused'),
  ('food_set_weekly_budget', tap.budget(tap.long_part()), 'energyKcal/required', 'a budget of 21 fraction digits is refused'),
  ('transfer_import_activities', tap.activity(jsonb_build_object('distanceM', tap.long_whole())),
    'distanceM/invalid', 'an imported distance of 21 whole digits is refused'),
  ('transfer_import_activities', tap.activity(jsonb_build_object('energyKcal', tap.long_part())),
    'energyKcal/invalid', 'an imported energy of 21 fraction digits is refused'),
  ('transfer_import_batch', tap.batch(tap.long_whole()), 'rows/invalid_set', 'an imported load of 21 whole digits is refused'),
  ('transfer_import_batch', tap.batch(tap.long_part()), 'rows/invalid_set', 'an imported load of 21 fraction digits is refused')
) c(fn, body, want, what);
select is(tap.cmd('strength_finish_session', tap.workout(v)) #>> '{error,code}', 'invalid_set',
  'a set load of ' || length(v) || ' characters is refused')
from unnest(array[tap.long_whole(), tap.long_part(), '1.' || repeat('0', 20) || '1']) v;
select is((select count(*) from public.food_entries where client_id = :a)
        + (select count(*) from public.food_personal_foods where client_id = :a)
        + (select count(*) from public.food_goals where client_id = :a)
        + (select count(*) from public.food_nutrient_targets where client_id = :a)
        + (select count(*) from public.food_weekly_budgets where client_id = :a)
        + (select count(*) from public.strength_sessions where client_id = :a)
        + (select count(*) from public.transfer_imported_activities where client_id = :a), 0::bigint,
  'the refused calls stored nothing');

-- 20 fraction digits pass and are stored exactly.
\set ok20 '''1.11111111111111111111'''
select is(tap.cmd(c.fn, c.body) #>> '{ok}', 'true', c.fn || ' accepts 20 fraction digits')
from (values
  ('food_save_entry', tap.entry(jsonb_build_object('labelEnergyValue', :ok20, 'saltPerBasis', :ok20))),
  ('food_save_personal_food', tap.pfood(jsonb_build_object('energyValue', :ok20))),
  ('food_save_target', tap.target(:ok20)),
  ('strength_finish_session', tap.workout(:ok20)),
  ('transfer_import_batch', tap.batch(:ok20))) c(fn, body);
select is((select array_agg(distinct load_value) from public.strength_sets where client_id = :a), array[:ok20::numeric],
  'the logged and the imported load are stored exactly');
select is((select label_energy_value from public.food_entries where client_id = :a), :ok20::numeric,
  'the label energy is stored exactly');

select * from finish();
rollback;
