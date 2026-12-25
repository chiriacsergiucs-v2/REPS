-- Routine item editor command (Task 197, PT-258; PF-114; C-FO-52 food_save_routine_item), migration 20261224020100.
-- The caller's item is created, or replaced whole with `baseRevision`; bad values are typed `invalid` naming the field
-- and store nothing (QG-15); another account's item is not_found; the same operation id writes once; a trainer with a
-- nutrition grant reads nothing (BR-025); anon is refused. The screens of Task 197 (card, editor, route, F-031 flag)
-- are UI and stay a gap row. Synthetic accounts only (FX-01, FX-02): c3 shares nutrition with trainer T.
begin;
\ir _helpers.psql
\ir _coaching_fixture.psql
select plan(35);

select tap.new_account_without_consent('7e000000-0000-4000-8000-0000000000d1', 'routine-save-noconsent@example.test');
\set nc '''7e000000-0000-4000-8000-0000000000d1'''

create function tap.save_item(p_sub uuid, p_op uuid, p_item jsonb) returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.food_save_routine_item(%L::uuid, %L::jsonb)', p_op, p_item));
$$;
-- A valid item: yogurt 60 kcal per 100 g x 150 g, due Monday and Wednesday.
create function tap.item_in(p_extra jsonb default '{}'::jsonb) returns jsonb language sql as $$
  select jsonb_build_object('foodName', 'Iaurt natural', 'labelEnergyValue', '60', 'energyUnit', 'kcal',
    'basis', 'per_100_g', 'preparationState', 'not_stated', 'portionQuantity', '150', 'weekdays', jsonb_build_array(3, 1)) || p_extra;
$$;
create function tap.items_of(p_client uuid) returns bigint language sql as $$
  select count(*) from public.food_routine_items where client_id = p_client $$;

-- Authorization first.
select is(tap.as_role('anon', null, $$ select public.food_save_routine_item(gen_random_uuid(), '{}'::jsonb) $$)->>'sqlstate', '42501',
  'T-020 an anonymous save is refused');
select is(tap.save_item(null, '7e197000-0000-4000-8000-000000000001', tap.item_in()) #>> '{error,kind}', 'unauthenticated',
  'C-FO-52 a save without a signed-in actor is refused');
select is(tap.save_item(:nc, '7e197000-0000-4000-8000-000000000002', tap.item_in()) #>> '{error,kind}', 'consent_required',
  'C-FO-52 without a health consent the save answers consent_required');
select is(tap.items_of(:nc), 0::bigint, 'C-FO-52 the consent gate stored no item');

-- Create: the weekdays are stored sorted, active defaults to true.
create temp table i1 as select tap.save_item(:c3, '7e197000-0000-4000-8000-000000000010', tap.item_in()) as r;
select is((select r #>> '{ok}' from i1), 'true', 'C-FO-52 an item is created');
select is((select (r #> '{value}') - 'id' from i1), jsonb_build_object('foodName', 'Iaurt natural', 'labelEnergyValue', '60',
  'energyUnit', 'kcal', 'basis', 'per_100_g', 'preparationState', 'not_stated', 'portionQuantity', '150',
  'weekdays', jsonb_build_array(1, 3), 'active', true, 'revision', 1),
  'C-FO-52 the answer holds the values as text, the weekdays sorted, active true and revision 1');
select is(tap.items_of('7e000000-0000-4000-8000-0000000000c3'), 1::bigint, 'C-FO-52 one row is stored');

-- Replay and conflict.
select is(tap.save_item(:c3, '7e197000-0000-4000-8000-000000000010', tap.item_in()), (select r from i1),
  'T-023 BR-019 a retry with the same operation id answers the first result');
select is(tap.items_of('7e000000-0000-4000-8000-0000000000c3'), 1::bigint, 'T-023 the retry wrote one item');
select is(tap.save_item(:c3, '7e197000-0000-4000-8000-000000000010', tap.item_in('{"portionQuantity": "200"}')) #>> '{error,kind}',
  'operation_conflict', 'T-026 the same id with a changed payload is operation_conflict');

-- Replace whole with baseRevision; stale; missing base; not_found.
select is((tap.save_item(:c3, '7e197000-0000-4000-8000-000000000011', tap.item_in(jsonb_build_object('itemId', (select r #>> '{value,id}' from i1),
  'baseRevision', 1, 'portionQuantity', '200', 'active', false))) #> '{value}') - 'id',
  jsonb_build_object('foodName', 'Iaurt natural', 'labelEnergyValue', '60', 'energyUnit', 'kcal', 'basis', 'per_100_g',
    'preparationState', 'not_stated', 'portionQuantity', '200', 'weekdays', jsonb_build_array(1, 3), 'active', false, 'revision', 2),
  'C-FO-52 a replace with the current base changes the item, deactivates it and adds one revision');
select is(tap.items_of('7e000000-0000-4000-8000-0000000000c3'), 1::bigint, 'C-FO-52 the replace stored no second item');
select is((tap.save_item(:c3, '7e197000-0000-4000-8000-000000000012', tap.item_in(jsonb_build_object('itemId', (select r #>> '{value,id}' from i1),
  'baseRevision', 1))) #> '{error}') #- '{current,id}', jsonb_build_object('kind', 'stale_revision', 'currentRevision', 2, 'current',
  jsonb_build_object('foodName', 'Iaurt natural', 'labelEnergyValue', '60', 'energyUnit', 'kcal', 'basis', 'per_100_g',
    'preparationState', 'not_stated', 'portionQuantity', '200', 'weekdays', jsonb_build_array(1, 3), 'active', false, 'revision', 2)),
  'T-025 a stale base answers the current revision and item');
select is((select portion_quantity from public.food_routine_items where id = (select (r #>> '{value,id}')::uuid from i1)), 200::numeric,
  'T-025 the stale save changed nothing');
select is(tap.save_item(:c3, '7e197000-0000-4000-8000-000000000013', tap.item_in(jsonb_build_object('itemId', (select r #>> '{value,id}' from i1))))
  #> '{error}', '{"kind": "invalid", "field": "baseRevision", "code": "required"}'::jsonb, 'C-FO-52 a replace without a base revision is invalid');
select is(tap.save_item(:c4, '7e197000-0000-4000-8000-000000000014', tap.item_in(jsonb_build_object('itemId', (select r #>> '{value,id}' from i1),
  'baseRevision', 2))) #> '{error}', '{"kind": "not_found"}'::jsonb, 'T-187 another account''s item is not_found');
select is(tap.save_item(:c3, '7e197000-0000-4000-8000-000000000015', tap.item_in(jsonb_build_object('itemId', gen_random_uuid(),
  'baseRevision', 1))) #> '{error}', '{"kind": "not_found"}'::jsonb, 'T-187 a missing item is not_found, as another account''s');
select is(tap.items_of('7e000000-0000-4000-8000-0000000000c4'), 0::bigint, 'T-187 the other account stored nothing');

-- Bad values are typed invalid with the field; nothing is stored.
select is(tap.save_item(:c3, '7e197000-0000-4000-8000-000000000020', tap.item_in('{"basis": null}')) #> '{error}',
  '{"kind": "invalid", "field": "basis", "code": "required"}'::jsonb, 'C-FO-52 BR-002 no basis is invalid');
select is(tap.save_item(:c3, '7e197000-0000-4000-8000-000000000021', tap.item_in('{"basis": "whole_portion"}')) #>> '{error,field}', 'basis',
  'C-FO-52 a basis other than the label ones is invalid');
select is(tap.save_item(:c3, '7e197000-0000-4000-8000-000000000022', tap.item_in('{"energyUnit": "btu"}')) #> '{error}',
  '{"kind": "invalid", "field": "energyUnit", "code": "required"}'::jsonb, 'C-FO-52 a bad unit is invalid');
select is(tap.save_item(:c3, '7e197000-0000-4000-8000-000000000023', tap.item_in('{"labelEnergyValue": "-1"}')) #> '{error}',
  '{"kind": "invalid", "field": "labelEnergyValue", "code": "required_non_negative"}'::jsonb, 'C-FO-52 a negative label value is invalid');
select is(tap.save_item(:c3, '7e197000-0000-4000-8000-000000000024', tap.item_in('{"portionQuantity": "0"}')) #> '{error}',
  '{"kind": "invalid", "field": "portionQuantity", "code": "positive"}'::jsonb, 'C-FO-52 a portion of 0 is invalid');
select is(tap.save_item(:c3, '7e197000-0000-4000-8000-000000000025', tap.item_in('{"portionMeasure": "mL"}')) #> '{error}',
  '{"kind": "invalid", "field": "portionQuantity", "code": "measure_mismatch"}'::jsonb, 'C-FO-52 BR-004 a measure that does not match the basis is invalid');
select is(tap.save_item(:c3, '7e197000-0000-4000-8000-000000000026', tap.item_in('{"weekdays": []}')) #> '{error}',
  '{"kind": "invalid", "field": "weekdays", "code": "required"}'::jsonb, 'C-FO-52 no weekday is invalid');
select is(tap.save_item(:c3, '7e197000-0000-4000-8000-000000000027', tap.item_in('{"weekdays": "1"}')) #>> '{error,code}', 'required',
  'C-FO-52 weekdays that are not a list are invalid');
select is(tap.save_item(:c3, '7e197000-0000-4000-8000-000000000028', tap.item_in('{"weekdays": [0, 1]}')) #> '{error}',
  '{"kind": "invalid", "field": "weekdays", "code": "invalid"}'::jsonb, 'C-FO-52 weekday 0 is invalid');
select is(tap.save_item(:c3, '7e197000-0000-4000-8000-000000000029', tap.item_in('{"weekdays": [8]}')) #>> '{error,code}', 'invalid',
  'C-FO-52 weekday 8 is invalid');
select is(tap.save_item(:c3, '7e197000-0000-4000-8000-00000000002a', tap.item_in('{"weekdays": [2, 2]}')) #>> '{error,code}', 'invalid',
  'C-FO-52 a weekday listed twice is invalid');
select is(tap.items_of('7e000000-0000-4000-8000-0000000000c3'), 1::bigint, 'C-FO-52 QG-15 the refusals stored nothing');
select is((select weekdays::text from public.food_routine_items where id = (select (r #>> '{value,id}')::uuid from i1)), '{1,3}',
  'C-FO-52 the refusals changed no stored weekday');

-- Owner-only (BR-025) and direct writes.
select is(tap.call(:c3, 'select count(*) from public.food_routine_items'), '1', 'the owner reads her item');
select is(tap.call(:t, 'select count(*) from public.food_routine_items'), '0',
  'T-010 BR-025 a trainer with a nutrition grant reads no routine item');
select is(tap.call(:c4, 'select count(*) from public.food_routine_items'), '0', 'T-010 another account reads no routine item');
select is(tap.as_role('authenticated', '7e000000-0000-4000-8000-0000000000c3', $$ insert into public.food_routine_items
  (client_id, label_energy_value, energy_unit, basis, portion_quantity, weekdays, created_operation_id) values
  ('7e000000-0000-4000-8000-0000000000c3', 1, 'kcal', 'per_100_g', 1, '{1}', gen_random_uuid()) $$)->>'sqlstate', '42501',
  'T-018 a direct insert of an item is refused');

select * from finish();
rollback;
