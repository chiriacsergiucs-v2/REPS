-- Diary entries of one catalog product or one personal food become one grocery line, whatever their names say
-- (migrations 20261231098900 and 20261231099100). Synthetic accounts and foods only (FX-01).
begin;
\ir _helpers.psql
\ir _coaching_fixture.psql
select plan(3);

insert into public.food_catalog_products (id, source, source_code, name, fetched_at) values
  ('6c000000-0000-4000-8000-0000000000f1', 'curated', 'sintetic-grocery-1', 'Iaurt sintetic', now()),
  ('6c000000-0000-4000-8000-0000000000f2', 'curated', 'sintetic-grocery-2', 'Chefir sintetic', now());
insert into public.food_entries (client_id, route, food_name, label_energy_value, energy_unit, basis,
  preparation_state, portion_quantity, portion_measure, energy_value, journal_date, entry_zone, created_operation_id,
  catalog_product_id)
select :c3, 'catalog', e.name, 100, 'kcal', 'per_100_g', 'as_sold', e.qty, 'g', e.qty, '2027-05-01',
       'Europe/Bucharest', gen_random_uuid(), ('6c000000-0000-4000-8000-0000000000' || e.product)::uuid
  from (values ('Iaurt', 10, 'f1'), ('Iaurt de dimineata', 20, 'f1'), ('Iaurt', 5, 'f2')) e(name, qty, product);
create temp table g as select tap.call(:c3, 'select public.food_build_grocery_list(gen_random_uuid(), '
  '''{"from": "2027-05-01", "to": "2027-05-01"}''::jsonb)') r;
select is((select r ->> 'ok' from g), 'true', 'the list is built');
select is((select jsonb_agg(i ->> 'quantity' order by (i ->> 'quantity')::numeric)
             from g, jsonb_array_elements(r #> '{value,items}') i), '["5", "30"]'::jsonb,
  'one product merges under two names; the same name of another product stays apart');
select is((select count(*) from public.food_grocery_items where client_id = :c3), 2::bigint, 'two lines are stored');

select * from finish();
rollback;
