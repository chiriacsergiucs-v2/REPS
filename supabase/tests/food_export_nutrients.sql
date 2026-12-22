-- Food export nutrient columns (Task 858; C-TR-10 transfer_export_food): SQL parity with the CSV columns of
-- packages/domain-transfer/src/model/export-food-csv.ts. Every entry column of FOOD_EXPORT_COLUMNS is in the exported
-- entry and equals the stored row. Authorization and ranges are in transfer_export_food.sql.
begin;
\ir _helpers.psql
select plan(5);

select tap.new_account('e8580000-0000-4000-8000-0000000000a1', 'export-nutrients@example.test');
\set c '''e8580000-0000-4000-8000-0000000000a1'''

create function tap.save(p_entry jsonb) returns jsonb language sql as $$
  select tap.as_role('authenticated', 'e8580000-0000-4000-8000-0000000000a1',
    format('select public.food_save_entry(gen_random_uuid(), %L::jsonb)', p_entry)) -> 'value';
$$;
select is(tap.save('{"route": "manual", "foodName": "Plin", "labelEnergyValue": "60", "energyUnit": "kcal",
    "basis": "per_100_g", "portionQuantity": "150", "journalDate": "2026-12-03", "entryZone": "Europe/Bucharest",
    "proteinPerBasis": "1.10", "fatPerBasis": "2.2", "carbohydratePerBasis": "3.3", "fibrePerBasis": "4.4",
    "sugarsPerBasis": "5.5", "saltPerBasis": "0.6", "saturatedFatPerBasis": "0.7", "cholesterolPerBasis": "8",
    "sodiumPerBasis": "0"}') #>> '{ok}', 'true', 'precondition: an entry with every nutrient');
select is(tap.save('{"route": "manual", "foodName": "Gol", "labelEnergyValue": "10", "energyUnit": "kcal",
    "basis": "per_100_g", "portionQuantity": "100", "journalDate": "2026-12-04", "entryZone": "Europe/Bucharest"}')
  #>> '{ok}', 'true', 'precondition: an entry with none');
create temp table x as select tap.as_role('authenticated', :c,
  'select public.transfer_export_food(''2026-12-03'', ''2026-12-04'')') #> '{value,value,entries}' as e;

select is((select (e -> 0) - 'id' - 'clientId' - 'route' - 'preparationState' - 'entryZone' - 'copiedFrom'
    - 'replacedBy' - 'recordedAt' - 'updatedAt' - 'deletedAt' - 'revision' from x),
  '{"journalDate": "2026-12-03", "foodName": "Plin", "labelEnergyValue": "60", "basis": "per_100_g",
    "portionQuantity": "150", "portionMeasure": "g", "energyValue": "90", "energyUnit": "kcal",
    "proteinPerBasis": "1.1", "fatPerBasis": "2.2", "carbohydratePerBasis": "3.3", "fibrePerBasis": "4.4",
    "sugarsPerBasis": "5.5", "saltPerBasis": "0.6", "saturatedFatPerBasis": "0.7", "cholesterolPerBasis": "8",
    "sodiumPerBasis": "0"}'::jsonb, 'every CSV column of the entry is exported as canonical text');
select is((select e #>> '{0,id}' from x), (select id::text from public.food_entries where client_id = :c
    and food_name = 'Plin'), 'the entryId column is the stored id');
select is((select count(*) from x, unnest(array['proteinPerBasis', 'fatPerBasis', 'carbohydratePerBasis',
    'fibrePerBasis', 'sugarsPerBasis', 'saltPerBasis', 'saturatedFatPerBasis', 'cholesterolPerBasis',
    'sodiumPerBasis']) k where x.e -> 1 ? k and x.e -> 1 -> k = 'null'::jsonb), 9::bigint,
  'an absent nutrient is null, never 0');

select * from finish();
rollback;
