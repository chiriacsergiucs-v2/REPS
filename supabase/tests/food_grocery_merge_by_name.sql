-- Diary entries with neither a catalog product nor a personal food merge by identical name and unit (owner 2026-12-24).
begin;
\ir _helpers.psql
\ir _coaching_fixture.psql
select plan(3);

create function tap.save(p_date date, p_name text, p_qty text) returns jsonb language sql as $$
  select tap.call('7e000000-0000-4000-8000-0000000000c3', format(
    'select public.food_save_entry(gen_random_uuid(), %L::jsonb)', jsonb_strip_nulls(jsonb_build_object(
      'route', 'manual', 'foodName', p_name, 'labelEnergyValue', '100', 'energyUnit', 'kcal', 'basis', 'per_100_g',
      'portionQuantity', p_qty, 'portionMeasure', 'g', 'journalDate', p_date, 'entryZone', 'Europe/Bucharest'))));
$$;
select tap.save('2027-05-01', 'Covrig', '10'), tap.save('2027-05-02', 'Covrig', '20'),
  tap.save('2027-05-02', 'covrig', '5'), tap.save('2027-05-03', null, '1'), tap.save('2027-05-03', null, '2');
create temp table g as select tap.call(:c3, 'select public.food_build_grocery_list(gen_random_uuid(), '
  '''{"from": "2027-05-01", "to": "2027-05-03"}''::jsonb)') r;
select is((select jsonb_array_length(r #> '{value,items}') from g), 4, 'only identical names merge');
select is((select i ->> 'quantity' from g, jsonb_array_elements(r #> '{value,items}') i where i ->> 'label' = 'Covrig'),
  '30', 'with the sum');
select is((select count(*) from g, jsonb_array_elements(r #> '{value,items}') i where i ->> 'label' is null), 2::bigint,
  'unnamed entries stay apart');

select * from finish();
rollback;
