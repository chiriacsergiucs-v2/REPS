-- The product reference of a revised catalog entry (Task 262, F-102): migration 20261231095600. A change of the name, the
-- basis, the unit, the label energy or a per-basis value clears catalog_product_id; a change of portion, state or date
-- keeps it. Synthetic account and product only.
begin;
\ir _helpers.psql
select plan(18);

select tap.new_account('e9560000-0000-4000-8000-0000000000a1', 'revise-product@example.test');
insert into public.food_catalog_products (id, source, source_code, name, energy_kcal_per_100g, fetched_at)
values ('e9560000-0000-4000-8000-0000000000f1', 'curated', 'sintetic-956', 'Iaurt sintetic', 60, now());

create function tap.entry(p_patch jsonb) returns jsonb language sql as $$
  select jsonb_build_object('route', 'catalog', 'catalogProductId', 'e9560000-0000-4000-8000-0000000000f1',
    'foodName', 'Iaurt sintetic', 'labelEnergyValue', '60', 'energyUnit', 'kcal', 'basis', 'per_100_g',
    'preparationState', 'not_stated', 'portionQuantity', '150', 'proteinPerBasis', '4.5', 'fatPerBasis', '3',
    'saltPerBasis', '0.1', 'journalDate', '2026-12-08', 'entryZone', 'Europe/Bucharest') || p_patch;
$$;
-- Saves a catalog entry, revises it with the patch and answers "<ok>/<reference kept>/<route>/<reference stored>".
create function tap.revised(p_patch jsonb) returns text language plpgsql as $$
declare
  v_me constant uuid := 'e9560000-0000-4000-8000-0000000000a1'; v_id uuid; v jsonb;
begin
  v_id := tap.as_role('authenticated', v_me, format('select public.food_save_entry(gen_random_uuid(), %L::jsonb)',
    tap.entry('{}'))) #>> '{value,value,id}';
  if not exists (select 1 from public.food_entries where id = v_id and catalog_product_id is not null) then
    return 'the saved entry has no product';
  end if;
  v := tap.as_role('authenticated', v_me, format('select public.food_revise_entry(gen_random_uuid(), %L::uuid, 1, %L::jsonb)',
    v_id, tap.entry(p_patch))) -> 'value';
  return concat_ws('/', v ->> 'ok', (v -> 'value') ? 'catalogProductId', v #>> '{value,route}',
    (select catalog_product_id is not null from public.food_entries where id = v_id));
end $$;

select is(tap.revised(c.patch), 'true/t/catalog/t', 'kept: ' || c.what)
from (values ('{}'::jsonb, 'nothing changes'), ('{"portionQuantity": "200"}', 'the portion'),
  ('{"journalDate": "2026-12-07"}', 'the date'), ('{"preparationState": "prepared"}', 'the preparation state'),
  ('{"labelEnergyValue": "60.0", "proteinPerBasis": "4.50"}', 'the same numbers written with more zeros'),
  ('{"foodName": "  Iaurt sintetic "}', 'spaces around the name')) c(patch, what);
select is(tap.revised(c.patch), 'true/f/catalog/f', 'cleared: ' || c.what)
from (values ('{"foodName": "Iaurt de casa"}'::jsonb, 'the name'), ('{"foodName": null}', 'no name'),
  ('{"basis": "per_100_ml"}', 'the basis'), ('{"energyUnit": "kJ"}', 'the unit'),
  ('{"labelEnergyValue": "61"}', 'the label energy'), ('{"proteinPerBasis": "5"}', 'protein'),
  ('{"fatPerBasis": null}', 'fat removed'), ('{"carbohydratePerBasis": "6"}', 'carbohydrate added'),
  ('{"fibrePerBasis": "1"}', 'fibre added'), ('{"saltPerBasis": "0.2"}', 'salt'),
  ('{"sodiumPerBasis": "40"}', 'sodium added'), ('{"cholesterolPerBasis": "2"}', 'cholesterol added')) c(patch, what);

select * from finish();
rollback;
