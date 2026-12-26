-- Catalog verification, the verified-only search (Task 269; F-105) and the Nutri-Score grade it answers (Task 257,
-- SQL half; F-100), migrations 20261231102690 and 20261231120000. Synthetic products only.
begin;
\ir _helpers.psql
select plan(12);

select tap.new_account('e2690000-0000-4000-8000-0000000000a1', 'verify-reader@example.test');
create function tap.row(p_code text, p_extra jsonb default '{}') returns jsonb language sql as $$
  select jsonb_build_object('source', 'curated', 'sourceCode', p_code, 'name', 'Zzverif ' || p_code,
    'energyKcalPer100g', '100', 'fetchedAt', '2026-12-01T00:00:00Z') || p_extra $$;
create function tap.search(p_args text default '') returns jsonb language sql as $$
  select tap.as_role('authenticated', 'e2690000-0000-4000-8000-0000000000a1',
    'select public.food_search_catalog(''zzverif'', 10' || p_args || ')') -> 'value' $$;
create function tap.codes(p jsonb) returns text language sql as $$
  select coalesce(string_agg(x ->> 'sourceCode', ',' order by x ->> 'sourceCode'), '')
  from jsonb_array_elements(p #> '{value,products}') x $$;

select private.food_catalog_upsert(jsonb_build_array(
  tap.row('v-1', '{"verification": "verified", "nutriscoreGrade": "a"}'), tap.row('v-2')));
select is(tap.codes(tap.search()), 'v-1,v-2', 'the default search returns both');
select is(tap.codes(tap.search(', false')), 'v-1,v-2', 'false is the default');
select is(tap.codes(tap.search(', true')), 'v-1', 'verified only');
select is(tap.search() #>> '{value,products,0,verification}', 'verified', 'Task 270 the search answers the verification');
select is(tap.search() #> '{value,products,1,verification}', 'null'::jsonb, 'Task 270 and null without one');
select is(tap.search(', null') #> '{error}', '{"kind": "invalid", "field": "verifiedOnly", "code": "required"}'::jsonb,
  'a null argument is refused');
select is(tap.search() #>> '{value,products,0,nutriscoreGrade}', 'a', 'Task 257 the search answers the grade');
select is(tap.search() #> '{value,products,1,nutriscoreGrade}', 'null'::jsonb, 'Task 257 and null without one');
select throws_ok($$ select private.food_catalog_upsert(jsonb_build_array(tap.row('v-3', '{"verification": "maybe"}'))) $$,
  '23514', null, 'a value outside the list is refused');
select throws_ok($$ select private.food_catalog_upsert(jsonb_build_array(tap.row('v-3', '{"nutriscoreGrade": "f"}'))) $$,
  '23514', null, 'so is an unknown grade');
select private.food_catalog_upsert(jsonb_build_array(tap.row('v-1')));
select is((select verification from public.food_catalog_products where source_code = 'v-1'), null,
  'an upsert without the value clears it');
select is(tap.codes(tap.search(', true')), '', 'and the product leaves the verified search');

select * from finish();
rollback;
