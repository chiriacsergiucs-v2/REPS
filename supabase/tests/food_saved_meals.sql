-- Saved meals (Task 147, PT-208; F-005; C-FO-38 food_save_saved_meal, C-FO-39 food_log_saved_meal), migration
-- 20261222010100. Owner-only reads (a trainer with a nutrition grant reads nothing, BR-025), anon refused, direct writes
-- refused. Logging writes one `copy` entry per line, once per operation id (T-023), again as separate entries under a
-- new id (T-024), and editing the meal later leaves logged entries unchanged (T-122 adapted: a copy is a stored value).
-- Refusals are typed values and store nothing: another account's or a missing meal is not_found, a bad line is invalid
-- with field and `line`, an energy-only line is refused, a stale baseRevision returns the current meal, the consent gate
-- applies. Synthetic accounts only (FX-01, FX-02): c3 owns the meals and shares nutrition with trainer T.
begin;
\ir _helpers.psql
\ir _coaching_fixture.psql
select plan(49);

select tap.new_account_without_consent('7e000000-0000-4000-8000-0000000000d1', 'meal-noconsent@example.test');
\set nc '''7e000000-0000-4000-8000-0000000000d1'''

create function tap.save_meal(p_sub uuid, p_op uuid, p_meal jsonb) returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.food_save_saved_meal(%L::uuid, %L::jsonb)', p_op, p_meal));
$$;
create function tap.log_meal(p_sub uuid, p_op uuid, p_meal uuid, p_date text) returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.food_log_saved_meal(%L::uuid, %L::uuid, %L::date, %L)',
    p_op, p_meal, p_date, 'Europe/Bucharest'));
$$;
-- A label line: the yogurt of FX-03 (60 kcal per 100 g x 150 g = 90 kcal) and bread (250 per 100 g x 40 g = 100 kcal).
create function tap.line(p_name text, p_v text, p_p text) returns jsonb language sql as $$
  select jsonb_build_object('foodName', p_name, 'labelEnergyValue', p_v, 'energyUnit', 'kcal', 'basis', 'per_100_g',
    'preparationState', 'not_stated', 'portionQuantity', p_p);
$$;
create function tap.meals(p_client uuid) returns bigint language sql as $$
  select count(*) from public.food_saved_meals where client_id = p_client $$;
create function tap.lines(p_client uuid) returns bigint language sql as $$
  select count(*) from public.food_saved_meal_lines where client_id = p_client $$;
create function tap.copies(p_client uuid) returns bigint language sql as $$
  select count(*) from public.food_entries where client_id = p_client and route = 'copy' $$;

-- Authorization first.
select is(tap.as_role('anon', null, $$ select public.food_save_saved_meal(gen_random_uuid(), '{}'::jsonb) $$)->>'sqlstate',
  '42501', 'C-FO-38 an anonymous call of food_save_saved_meal is refused');
select is(tap.as_role('anon', null, $$ select public.food_log_saved_meal(gen_random_uuid(), gen_random_uuid(),
  '2026-12-20'::date, 'Europe/Bucharest') $$)->>'sqlstate', '42501', 'C-FO-39 an anonymous call of food_log_saved_meal is refused');
select is(tap.as_role('anon', null, 'select count(*) from public.food_saved_meals')->>'sqlstate', '42501',
  'T-020 anon reads no saved meal');
select is(tap.as_role('anon', null, 'select count(*) from public.food_saved_meal_lines')->>'sqlstate', '42501',
  'T-020 anon reads no saved meal line');
select is(tap.save_meal(null, '7e147000-0000-4000-8000-000000000001', jsonb_build_object('name', 'x',
  'lines', jsonb_build_array(tap.line('Iaurt', '60', '150')))) #>> '{error,kind}', 'unauthenticated',
  'C-FO-38 a save without a signed-in actor is refused');
select is(tap.save_meal(:nc, '7e147000-0000-4000-8000-000000000002', jsonb_build_object('name', 'Mic dejun',
  'lines', jsonb_build_array(tap.line('Iaurt', '60', '150')))) #>> '{error,kind}', 'consent_required',
  'C-FO-38 without a health consent the save answers consent_required');
select is(tap.meals(:nc), 0::bigint, 'C-FO-38 the consent gate stored no meal');

-- C-FO-38: create. Two lines in position order, energy as stored values (BR-001).
create temp table m1 as select tap.save_meal(:c3, '7e147000-0000-4000-8000-000000000010', jsonb_build_object(
  'name', ' Mic dejun ', 'lines', jsonb_build_array(tap.line('Iaurt natural', '60', '150'), tap.line('Pâine', '250', '40')))) as r;
select is((select r #>> '{ok}' from m1), 'true', 'C-FO-38 a saved meal is created');
select is((select r #>> '{value,name}' from m1), 'Mic dejun', 'C-FO-38 the name is stored trimmed');
select is((select r #>> '{value,revision}' from m1), '1', 'C-FO-38 a new meal has revision 1');
select is((select jsonb_agg(l ->> 'energyValue' order by o) from m1, jsonb_array_elements(r #> '{value,lines}')
           with ordinality x(l, o)), '["90", "100"]'::jsonb, 'C-FO-38 the lines keep their order and energy 90 and 100');
select is(tap.meals(:c3), 1::bigint, 'C-FO-38 one meal is stored');
select is(tap.lines(:c3), 2::bigint, 'C-FO-38 two lines are stored');

-- Same operation id: the first result and one meal; a changed payload is a conflict.
select is(tap.save_meal(:c3, '7e147000-0000-4000-8000-000000000010', jsonb_build_object(
  'name', ' Mic dejun ', 'lines', jsonb_build_array(tap.line('Iaurt natural', '60', '150'), tap.line('Pâine', '250', '40')))),
  (select r from m1), 'T-023 BR-019 a retry with the same operation id answers the first result');
select is(tap.meals(:c3), 1::bigint, 'T-023 the retry stored no second meal');
select is(tap.save_meal(:c3, '7e147000-0000-4000-8000-000000000010', jsonb_build_object('name', 'Altceva',
  'lines', jsonb_build_array(tap.line('Iaurt natural', '60', '150')))) #>> '{error,kind}', 'operation_conflict',
  'T-026 the same id with another payload is operation_conflict');
select is(tap.lines(:c3), 2::bigint, 'T-026 the conflict stored nothing');

-- Reads are owner-only (BR-025): the trainer with a current nutrition grant and another account read nothing.
select is(tap.call(:c3, 'select count(*) from public.food_saved_meals'), '1', 'AC 1 the owner reads her meal');
select is(tap.call(:c3, 'select count(*) from public.food_saved_meal_lines'), '2', 'AC 1 the owner reads her lines');
select is(tap.call(:t, 'select count(*) from public.food_saved_meals'), '0',
  'T-010 BR-025 a trainer with a nutrition grant reads no saved meal');
select is(tap.call(:t, 'select count(*) from public.food_saved_meal_lines'), '0',
  'T-010 BR-025 a trainer with a nutrition grant reads no saved meal line');
select is(tap.call(:c4, 'select count(*) from public.food_saved_meals'), '0', 'T-010 another account reads no saved meal');
select is(tap.as_role('authenticated', '7e000000-0000-4000-8000-0000000000c3', $$ insert into public.food_saved_meals
  (client_id, name, created_operation_id) values ('7e000000-0000-4000-8000-0000000000c3', 'x', gen_random_uuid()) $$)
  ->>'sqlstate', '42501', 'T-018 a direct insert of a saved meal is refused');

-- C-FO-39: log on a date. One copy entry per line.
create temp table l1 as select tap.log_meal(:c3, '7e147000-0000-4000-8000-000000000020', (select (r #>> '{value,id}')::uuid from m1),
  '2026-12-20') as r;
select is((select jsonb_array_length(r #> '{value,entries}') from l1), 2, 'C-FO-39 the answer lists two entries');
select is((select jsonb_agg(e ->> 'energyValue' order by o) from l1, jsonb_array_elements(r #> '{value,entries}')
           with ordinality x(e, o)), '["90", "100"]'::jsonb, 'C-FO-39 the entries carry the line energy in line order');
select is((select jsonb_agg(distinct e ->> 'route') from l1, jsonb_array_elements(r #> '{value,entries}') e),
  '["copy"]'::jsonb, 'C-FO-39 every entry is route copy');
select is((select count(*) from public.food_entries where client_id = '7e000000-0000-4000-8000-0000000000c3'
           and route = 'copy' and journal_date = '2026-12-20' and entry_zone = 'Europe/Bucharest'), 2::bigint,
  'C-FO-39 two copy entries sit on the chosen journal date');
-- T-023: the same operation id logs once.
select is(tap.log_meal(:c3, '7e147000-0000-4000-8000-000000000020', (select (r #>> '{value,id}')::uuid from m1), '2026-12-20'),
  (select r from l1), 'T-023 BR-019 a retry with the same operation id returns the first result');
select is(tap.copies(:c3), 2::bigint, 'T-023 the retry wrote no second set of entries');
select is(tap.log_meal(:c3, '7e147000-0000-4000-8000-000000000020', (select (r #>> '{value,id}')::uuid from m1), '2026-12-21')
          #>> '{error,kind}', 'operation_conflict', 'T-026 the same id with another date is operation_conflict');
-- T-024: a new operation id writes the lines again as separate entries.
select is(tap.log_meal(:c3, '7e147000-0000-4000-8000-000000000021', (select (r #>> '{value,id}')::uuid from m1), '2026-12-20')
          #>> '{ok}', 'true', 'T-024 a new operation id logs the meal again');
select is((select count(distinct id) from public.food_entries where client_id = '7e000000-0000-4000-8000-0000000000c3'
           and route = 'copy'), 4::bigint, 'T-024 four separate copy entries exist');

-- AC 4 (T-122 adapted): editing the meal later changes no logged entry.
select is(tap.save_meal(:c3, '7e147000-0000-4000-8000-000000000030', jsonb_build_object('mealId', (select r #>> '{value,id}' from m1),
  'baseRevision', 1, 'name', 'Mic dejun nou', 'lines', jsonb_build_array(tap.line('Iaurt natural', '120', '150'))))
  #>> '{value,revision}', '2', 'C-FO-38 a replace with the current baseRevision gives revision 2');
select is(tap.lines(:c3), 1::bigint, 'C-FO-38 the replace removed the old lines');
select is((select jsonb_agg(energy_value order by energy_value) from public.food_entries
           where client_id = '7e000000-0000-4000-8000-0000000000c3' and route = 'copy'), '[90, 90, 100, 100]'::jsonb,
  'T-122 the entries logged before the edit keep their energy');
select is(tap.save_meal(:c3, '7e147000-0000-4000-8000-000000000031', jsonb_build_object('mealId', (select r #>> '{value,id}' from m1),
  'baseRevision', 1, 'name', 'Vechi', 'lines', jsonb_build_array(tap.line('Iaurt natural', '60', '150')))) #>> '{error,kind}',
  'stale_revision', 'C-FO-38 a stale baseRevision is stale_revision');
select is(tap.save_meal(:c3, '7e147000-0000-4000-8000-000000000032', jsonb_build_object('mealId', (select r #>> '{value,id}' from m1),
  'baseRevision', 1, 'name', 'Vechi', 'lines', jsonb_build_array(tap.line('Iaurt natural', '60', '150'))))
  #>> '{error,current,name}', 'Mic dejun nou', 'C-FO-38 the stale answer carries the current meal');
select is(tap.save_meal(:c3, '7e147000-0000-4000-8000-000000000033', jsonb_build_object('mealId', (select r #>> '{value,id}' from m1),
  'name', 'Fără bază', 'lines', jsonb_build_array(tap.line('Iaurt natural', '60', '150')))) #>> '{error,field}',
  'baseRevision', 'C-FO-38 a replace without baseRevision is invalid');

-- not_found: another account's and a missing meal, on log and on replace; nothing is written.
select is(tap.log_meal(:c4, '7e147000-0000-4000-8000-000000000040', (select (r #>> '{value,id}')::uuid from m1), '2026-12-20')
          #> '{error}', '{"kind": "not_found"}'::jsonb, 'C-FO-39 another account''s meal is not_found with no content');
select is(tap.log_meal(:c3, '7e147000-0000-4000-8000-000000000041', gen_random_uuid(), '2026-12-20') #> '{error}',
  '{"kind": "not_found"}'::jsonb, 'C-FO-39 a missing meal is not_found');
select is(tap.save_meal(:c4, '7e147000-0000-4000-8000-000000000042', jsonb_build_object('mealId', (select r #>> '{value,id}' from m1),
  'baseRevision', 2, 'name', 'Furat', 'lines', jsonb_build_array(tap.line('Iaurt natural', '60', '150')))) #> '{error}',
  '{"kind": "not_found"}'::jsonb, 'C-FO-38 replacing another account''s meal is not_found');
select is((select name from public.food_saved_meals where id = (select (r #>> '{value,id}')::uuid from m1)), 'Mic dejun nou',
  'C-FO-38 the other account changed nothing');
select is(tap.copies(:c4), 0::bigint, 'C-FO-39 the refused log wrote no entry for the other account');

-- Bad lines are typed, name the field and the line, and store nothing.
create temp table before_bad as select tap.meals(:c3) as meals, tap.lines(:c3) as lines, tap.copies(:c3) as copies;
select is(tap.save_meal(:c3, '7e147000-0000-4000-8000-000000000050', jsonb_build_object('name', 'Rău', 'lines', jsonb_build_array(
  tap.line('Iaurt natural', '60', '150'), tap.line('Pâine', '250', '40') || '{"energyUnit": "btu"}'::jsonb))) #> '{error}',
  '{"kind": "invalid", "field": "energyUnit", "code": "required", "line": 2}'::jsonb,
  'C-FO-38 QG-15 a bad line is invalid with its field and line number');
select is(tap.save_meal(:c3, '7e147000-0000-4000-8000-000000000051', jsonb_build_object('name', 'Energie', 'lines', jsonb_build_array(
  jsonb_build_object('foodName', 'Gustare', 'labelEnergyValue', '500', 'energyUnit', 'kcal', 'basis', 'whole_portion',
    'wholePortionConfirmed', true)))) #> '{error}',
  '{"kind": "invalid", "field": "basis", "code": "required", "line": 1}'::jsonb,
  'C-FO-38 BR-002 an energy-only line is refused: a saved line carries a label basis');
select is(tap.save_meal(:c3, '7e147000-0000-4000-8000-000000000052', jsonb_build_object('name', '  ', 'lines',
  jsonb_build_array(tap.line('Iaurt natural', '60', '150')))) #> '{error}', '{"kind": "invalid", "field": "name", "code": "required"}'::jsonb,
  'C-FO-38 a blank name is invalid');
select is(tap.save_meal(:c3, '7e147000-0000-4000-8000-000000000053', jsonb_build_object('name', 'Gol', 'lines', '[]'::jsonb))
  #> '{error}', '{"kind": "invalid", "field": "lines", "code": "required"}'::jsonb, 'C-FO-38 a meal without lines is invalid');
select is((select jsonb_build_object('meals', tap.meals(:c3), 'lines', tap.lines(:c3), 'copies', tap.copies(:c3))), 
  (select jsonb_build_object('meals', meals, 'lines', lines, 'copies', copies) from before_bad),
  'C-FO-38 the refusals stored nothing');
select is(tap.log_meal(:c3, '7e147000-0000-4000-8000-000000000060', (select (r #>> '{value,id}')::uuid from m1), null)
          #> '{error}', '{"kind": "invalid", "field": "journalDate", "code": "required"}'::jsonb,
  'C-FO-39 BR-010 a log without a date is invalid and writes nothing');

select * from finish();
rollback;
