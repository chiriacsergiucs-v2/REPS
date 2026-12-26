-- The food catalog (Tasks 248, 249, 252, 256, 264, 262): migrations 20261231094400 to 20261231095200. Public reference
-- data every signed-in account reads and no client writes; private.food_catalog_upsert is the import's write half.
-- Synthetic products with made-up names only.
begin;
\ir _helpers.psql
select plan(52);

select tap.new_account('e9480000-0000-4000-8000-0000000000a1', 'catalog-reader@example.test');
select tap.new_account('e9480000-0000-4000-8000-0000000000a2', 'catalog-other@example.test');

create function tap.me(p_expr text) returns jsonb language sql as $$
  select tap.as_role('authenticated', 'e9480000-0000-4000-8000-0000000000a1', 'select ' || p_expr) -> 'value';
$$;
create function tap.row(p_code text, p_name text, p_gtin text, p_energy text) returns jsonb language sql as $$
  select jsonb_build_object('source', 'curated', 'sourceCode', p_code, 'name', p_name, 'gtin', p_gtin,
    'energyKcalPer100g', p_energy, 'fetchedAt', '2026-12-01T00:00:00Z');
$$;

-- The import write (Task 249).
select is(private.food_catalog_upsert(jsonb_build_array(
    tap.row('s-1', 'Brânză zzsintetic', '012345678905', '120'),
    tap.row('s-2', 'Zzsintetic fără energie', null, null))), 2, 'two rows are written');
select is(private.food_catalog_upsert(jsonb_build_array(
    tap.row('s-1', 'Brânză zzsintetic', '012345678905', '121'))), 1, 'a rerun updates the row');
select is((select count(*)::int || '/' || max(energy_kcal_per_100g) from public.food_catalog_products
            where source_code like 's-%'), '2/121', 'and adds none');
select throws_ok(
  $$ select private.food_catalog_upsert(jsonb_build_array(tap.row('s-3', 'Zzbun', null, '1'),
       tap.row('s-4', 'Zzrău', null, '-1'))) $$, '23514', null, 'a bad row fails the call');
select is((select count(*)::int from public.food_catalog_products where source_code in ('s-3', 's-4')), 0,
  'and nothing of that call is written');
select is(tap.as_role('authenticated', 'e9480000-0000-4000-8000-0000000000a1',
    'select to_jsonb(private.food_catalog_upsert(''[]''::jsonb))') ->> 'sqlstate', '42501', 'no API grant');

-- The import carries the Nutri-Score grade (Task 256); a row without one clears it.
select private.food_catalog_upsert(jsonb_build_array(
  tap.row('s-1', 'Brânză zzsintetic', '012345678905', '121') || '{"nutriscoreGrade": "b"}'));
select is((select nutriscore_grade from public.food_catalog_products where source_code = 's-1'), 'b',
  'the grade is written');
select private.food_catalog_upsert(jsonb_build_array(tap.row('s-1', 'Brânză zzsintetic', '012345678905', '121')));
select is((select nutriscore_grade from public.food_catalog_products where source_code = 's-1'), null,
  'and cleared when the source has none');

-- Read and write rights.
select is(tap.me('to_jsonb((select count(*) from public.food_catalog_products where source_code like ''s-%''))'),
  '2'::jsonb, 'a signed-in account reads the catalog');
select is(tap.as_role('anon', null, 'select to_jsonb(count(*)) from public.food_catalog_products') ->> 'sqlstate',
  '42501', 'anon does not');
select is(tap.as_role('authenticated', 'e9480000-0000-4000-8000-0000000000a1', c.stmt) ->> 'sqlstate', '42501',
  'no client ' || c.what)
from (values
  ($$insert into public.food_catalog_products (source, source_code, name, fetched_at)
     values ('curated', 's-9', 'Zz', now()) returning to_jsonb(id)$$, 'insert'),
  ($$update public.food_catalog_products set name = 'x' returning to_jsonb(id)$$, 'update'),
  ($$delete from public.food_catalog_products returning to_jsonb(id)$$, 'delete')) c(stmt, what);
select is(tap.as_role('anon', null, 'select ' || c.call) ->> 'sqlstate', '42501', 'anon cannot call ' || c.call)
from (values ($$public.food_search_catalog('zzsintetic', 5)$$), ($$public.food_lookup_gtin('012345678905')$$),
  ($$public.food_match_text('zzsintetic')$$)) c(call);

select is((select count(*)::int from pg_catalog.pg_indexes where schemaname = 'public'
            and tablename = 'food_catalog_products' and indexname in ('food_catalog_products_search',
              'food_catalog_products_gtin', 'food_catalog_products_match')), 3, 'the search, code and match indexes exist');

-- Search by word prefix, without diacritics (Task 248).
select is(tap.me($$public.food_search_catalog('branz zzsint', 5)$$) #>> '{value,products,0,sourceCode}', 's-1',
  'every word starts a word of the name');
select is(tap.me($$public.food_search_catalog('intetic', 5)$$) #> '{value,products}', '[]'::jsonb,
  'the middle of a word does not match');
select is(tap.me(format('public.food_search_catalog(%L, %s)', c.query, c.lim)) #>> '{error,code}', c.code,
  'search refuses: ' || c.code)
from (values ('', '5', 'required'), ('z', '5', 'too_short'), (repeat('z', 201), '5', 'too_long'),
  ('a b c d e f g h i j k', '5', 'too_many_words'), ('zz', '0', 'out_of_range'), ('zz', '51', 'out_of_range'),
  ('zz', 'null', 'out_of_range')) c(query, lim, code);

-- Barcode lookup (Task 252): the 14-digit form.
select is(tap.me(format('public.food_lookup_gtin(%L)', c.code)) #>> '{value,sourceCode}', 's-1', 'found as ' || c.code)
from (values ('012345678905'), ('0012345678905'), ('00012345678905')) c(code);
select is(tap.me($$public.food_lookup_gtin('10012345678902')$$) #>> '{error,kind}', 'not_found',
  'another packaging level is another code');
select is(tap.me($$public.food_lookup_gtin('123')$$) #>> '{error,code}', 'bad_format', 'a malformed code is refused');

-- Nutri-Score grade (Task 256).
select throws_ok($$ update public.food_catalog_products set nutriscore_grade = 'f' where source_code = 's-1' $$,
  '23514', null, 'an unknown grade is refused');
select lives_ok($$ update public.food_catalog_products set nutriscore_grade = 'e' where source_code = 's-1' $$,
  'a known grade is stored');
select is(tap.me($$public.food_lookup_gtin('012345678905')$$) #>> '{value,nutriscoreGrade}', 'e',
  'the barcode lookup answers the grade');
update public.food_catalog_products set nutriscore_grade = null where source_code = 's-1';
select is(tap.me($$public.food_lookup_gtin('012345678905')$$) #> '{value,nutriscoreGrade}', 'null'::jsonb,
  'and null when the source has none (BR-008)');
select is(tap.as_role('authenticated', null, $$select public.food_lookup_gtin('012345678905')$$)
  #>> '{value,error,kind}', 'unauthenticated', 'a session without an account is refused');

-- Text match (Task 264): candidates, unmatched words, refusals.
select is(tap.me($$public.food_match_text('cu zzsintetic, qqnimic 12')$$) #>> '{value,lines,0,word}', 'zzsintetic',
  'a matching word has a line');
select is(tap.me($$public.food_match_text('cu zzsintetic, qqnimic 12')$$) #> '{value,unmatched}',
  '["cu","qqnimic","12"]'::jsonb, 'the others are listed, never guessed');
select is(jsonb_array_length(tap.me($$public.food_match_text('zzsintetic')$$) #> '{value,lines,0,products}'), 2,
  'both products are candidates');
select is(tap.me(format('public.food_match_text(%L)', c.text)) #>> '{error,code}', c.code, 'match refuses: ' || c.code)
from (values ('', 'required'), (repeat('z', 501), 'too_long'),
  ('a b c d e f g h i j k l m n o p q r s t u', 'too_many_words')) c(text, code);

-- Route `catalog` and the recent entries (Task 262).
create function tap.entry(p_patch jsonb) returns text language sql as $$
  select format('public.food_save_entry(gen_random_uuid(), %L::jsonb)', jsonb_build_object('route', 'catalog',
    'catalogProductId', (select id from public.food_catalog_products where source_code = 's-1'),
    'foodName', 'Zzsintetic', 'labelEnergyValue', '121', 'energyUnit', 'kcal', 'basis', 'per_100_g',
    'preparationState', 'not_stated', 'portionQuantity', '100', 'journalDate', '2026-12-08',
    'entryZone', 'Europe/Bucharest') || p_patch);
$$;
select is(tap.me(tap.entry(c.patch)) #>> '{error,code}', c.code, 'catalog route: ' || c.code)
from (values ('{"catalogProductId": null}'::jsonb, 'required'),
  ('{"catalogProductId": "e9480000-0000-4000-8000-00000000dead"}', 'unknown'),
  ('{"catalogProductId": "nu"}', 'unknown')) c(patch, code);
select is(tap.me(tap.entry('{}')) #>> '{value,route}', 'catalog', 'a catalog entry is saved');
select is((select concat_ws('/', v ->> 'ok', (v -> 'value') ? 'catalogProductId')
             from tap.me(tap.entry('{"route": "manual"}')) v), 'true/f', 'another route ignores the reference');
select is(jsonb_array_length(tap.me('public.food_recent_entries(10)') #> '{value,entries}'), 2,
  'the owner reads the recent entries');
select is(tap.as_role('authenticated', 'e9480000-0000-4000-8000-0000000000a2',
    'select public.food_recent_entries(10)') #> '{value,value,entries}', '[]'::jsonb,
  'another account reads none of them');
select is(tap.me(format('public.food_recent_entries(%s)', c.lim)) #>> '{error,code}', 'out_of_range',
  'recent entries refuse the limit ' || c.lim)
from (values ('0'), ('51'), ('null')) c(lim);

select * from finish();
rollback;
