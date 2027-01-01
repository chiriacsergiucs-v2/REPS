-- Library recipes, food_search_library and food_meal_ideas (Tasks 281, 313, 770; C-FO-62, C-FO-63; F-128 In-app recipe
-- library, F-117 Meal ideas fitting the calorie limit): migrations 20261231030300, 030400, 070100 and 092500. The
-- recipes are reference data loaded as the owner of the database; signed-in users only read them. RLS completeness
-- (T-017) is generic in rls_everywhere.sql, the function grants and search_path in api_surface.sql. Synthetic accounts
-- only (FX-01).
begin;
\ir _helpers.psql
select plan(64);

select tap.new_account('e2810000-0000-4000-8000-0000000000a1', 'library-reader@example.test');
select tap.new_account('e2810000-0000-4000-8000-0000000000a2', 'library-other@example.test');
\set a '''e2810000-0000-4000-8000-0000000000a1'''
\set b '''e2810000-0000-4000-8000-0000000000a2'''

-- Reference rows: three kcal recipes, one kJ recipe and one of 0 energy. A marker word keeps real rows out of searches.
delete from public.food_library_recipes;
insert into public.food_library_recipes (id, title, portions, energy_per_portion, energy_unit) values
  ('e2810000-0000-4000-8000-000000000001', 'Zzsupa de linte', 4, 300, 'kcal'),
  ('e2810000-0000-4000-8000-000000000002', 'Zzsalata de linte', 2, 100, 'kcal'),
  ('e2810000-0000-4000-8000-000000000003', 'Zztocana de vita', 3, 500, 'kcal'),
  ('e2810000-0000-4000-8000-000000000004', 'Zzorez cu lapte', 2, 1000, 'kJ'),
  ('e2810000-0000-4000-8000-000000000005', 'Zzapa cu lamaie', 1, 0, 'kcal');
insert into public.food_library_recipe_steps values
  ('e2810000-0000-4000-8000-000000000001', 2, 'Fierbe.'), ('e2810000-0000-4000-8000-000000000001', 1, 'Spala.');
insert into public.food_library_recipe_ingredients values
  ('e2810000-0000-4000-8000-000000000001', 2, 'Apa', 500, 'mL'),
  ('e2810000-0000-4000-8000-000000000001', 1, 'Linte', 200.50, 'g');

create function tap.search(p_sub uuid, p_q text) returns jsonb language sql as $$
  select tap.as_role('authenticated', p_sub, format('select public.food_search_library(%L)', p_q)) -> 'value';
$$;
create function tap.ideas(p_sub uuid, p_date text, p_limit text, p_unit text) returns jsonb language sql as $$
  select tap.as_role('authenticated', p_sub, format('select public.food_meal_ideas(%L::date, %L::numeric, %L)',
    p_date, p_limit, p_unit)) -> 'value';
$$;
create function tap.titles(p jsonb, p_key text) returns text[] language sql as $$
  select coalesce(array_agg(x.v ->> 'title' order by x.o), '{}')
  from jsonb_array_elements(p #> array['value', p_key]) with ordinality x(v, o);
$$;

-- Authorization first: anon refused; every client write refused.
select is(tap.as_role('anon', null, 'select public.food_search_library(''linte'')')->>'sqlstate', '42501',
  'T-020 anon cannot search');
select is(tap.as_role('anon', null, 'select public.food_meal_ideas(''2026-12-10'', 500, ''kcal'')')->>'sqlstate', '42501',
  'T-020 anon cannot ask for ideas');
select is((select count(*) from unnest(array['food_library_recipes', 'food_library_recipe_steps',
    'food_library_recipe_ingredients']) t
  where tap.as_role('anon', null, format('select count(*) from public.%I', t))->>'sqlstate' = '42501'), 3::bigint,
  'T-020 anon reads none of the three tables');
select is((select count(*) from unnest(array['food_library_recipes', 'food_library_recipe_steps',
    'food_library_recipe_ingredients']) t
  cross join unnest(array['insert into public.%I default values', 'update public.%I set %s = %s',
    'delete from public.%I']) q
  where tap.as_role('authenticated', :a, case when q like 'update%' then format(q, t,
      case t when 'food_library_recipes' then 'title' else 'position' end,
      case t when 'food_library_recipes' then 'title' else 'position' end) else format(q, t) end)->>'sqlstate'
    = '42501'), 9::bigint, 'T-018 every client insert, update and delete is refused on the three tables');
select is(tap.as_role('authenticated', :b, 'select count(*) from public.food_library_recipes')->'value', '5'::jsonb,
  'T-010 any signed-in user reads the shared recipes');
select is(tap.as_role('authenticated', :b, 'select count(*) from public.food_library_recipe_steps')->'value', '2'::jsonb,
  'any signed-in user reads the steps');
select is(tap.as_role('authenticated', :b, 'select count(*) from public.food_library_recipe_ingredients')->'value',
  '2'::jsonb, 'any signed-in user reads the ingredient lines');
select is(tap.search(null, 'linte') #>> '{error,kind}', 'unauthenticated', 'search without an actor is unauthenticated');
select is(tap.ideas(null, '2026-12-10', '500', 'kcal') #>> '{error,kind}', 'unauthenticated',
  'ideas without an actor are unauthenticated');

-- food_search_library.
select is(tap.titles(tap.search(:a, 'linte'), 'recipes'), array['Zzsalata de linte', 'Zzsupa de linte'],
  'a signed-in search answers the matching titles, by title');
select is(tap.search(:a, 'linte') #>> '{ok}', 'true', 'the answer is ok');
select is(tap.search(:a, 'zzsupa') #> '{value,recipes,0}',
  jsonb_build_object('id', 'e2810000-0000-4000-8000-000000000001', 'title', 'Zzsupa de linte', 'portions', 4,
    'energyPerPortion', '300', 'energyUnit', 'kcal',
    'cookMinutes', null, 'costLevel', null, 'steps', jsonb_build_array('Spala.', 'Fierbe.'),
    'ingredients', jsonb_build_array(
      jsonb_build_object('foodName', 'Linte', 'quantity', '200.5', 'measure', 'g'),
      jsonb_build_object('foodName', 'Apa', 'quantity', '500', 'measure', 'mL'))),
  'the recipe value holds the steps and lines in position order');
select is(tap.titles(tap.search(:a, 'zzsup lin'), 'recipes'), array['Zzsupa de linte'], 'COR-4 each word matches as a prefix');
select is(tap.search(:a, 'inte') #> '{value,recipes}', '[]'::jsonb, 'a part inside a word matches nothing');
select is(tap.titles(tap.search(:a, 'ZZSALATĂ'), 'recipes'), array['Zzsalata de linte'], 'case and diacritics are ignored');
select is(tap.search(:a, 'linte & ! ( zzsupa') ->> 'ok', 'true', 'query operators are plain separators');
select is(tap.search(:a, repeat('a', 201)) -> 'error', '{"kind": "invalid", "field": "query", "code": "too_long"}'::jsonb,
  'over 200 characters is refused');
select is(tap.search(:a, repeat('a', 200)) #> '{value,recipes}', '[]'::jsonb, 'and 200 is searched');
select is(tap.search(:a, q.v) #> '{error}', '{"kind": "invalid", "field": "query", "code": "required"}'::jsonb,
  'a blank query is invalid (' || coalesce(quote_literal(q.v), 'null') || ')')
from (values (''), ('   '), (null)) q(v);
select is(tap.search(:a, $q$'; drop table x; --$q$) #>> '{ok}', 'true', 'SQL characters in the query are only words');

-- Task 324: the cook time and cost band filters. The rows above have both empty until here.
create function tap.filtered(p_args text) returns text[] language sql as $$
  select tap.titles(tap.as_role('authenticated', gen_random_uuid(),
    'select public.food_search_library(''linte'', ' || p_args || ')') -> 'value', 'recipes');
$$;
select is(tap.filtered('30, null'), '{}'::text[], 'a recipe without a cook time does not match a cook time filter');
select is(tap.filtered('null, ''expensive'''), '{}'::text[], 'nor a cost filter without a cost level');
select is(tap.filtered('null, null'), array['Zzsalata de linte', 'Zzsupa de linte'], 'no filter keeps both');
update public.food_library_recipes set cook_minutes = 10, cost_level = 'cheap' where title = 'Zzsalata de linte';
update public.food_library_recipes set cook_minutes = 30, cost_level = 'medium' where title = 'Zzsupa de linte';
select is(tap.filtered('29, null'), array['Zzsalata de linte'], 'only recipes at or under the asked time');
select is(tap.filtered('30, null'), array['Zzsalata de linte', 'Zzsupa de linte'], 'the asked time itself matches');
select is(tap.filtered('null, ''cheap'''), array['Zzsalata de linte'], 'cheap returns cheap only');
select is(tap.filtered('null, ''medium'''), array['Zzsalata de linte', 'Zzsupa de linte'], 'medium includes cheap');
select is(tap.filtered('null, ''expensive'''), array['Zzsalata de linte', 'Zzsupa de linte'], 'expensive includes all');
select is(tap.filtered('10, ''medium'''), array['Zzsalata de linte'], 'both filters apply together');
select is(tap.search(:a, 'zzsupa') #> '{value,recipes,0,cookMinutes}', '30'::jsonb, 'the recipe carries its cook time');
select is(tap.as_role('authenticated', :a, 'select public.food_search_library(''linte'', -1)') #>> '{value,error,field}',
  'maxCookMinutes', 'a negative time is invalid');
select is(tap.as_role('authenticated', :a, 'select public.food_search_library(''linte'', null, ''low'')')
  #>> '{value,error,field}', 'maxCostLevel', 'an unknown band is invalid');

-- UI audit F11: with no word typed a time or cost filter alone browses the library, by title (migration 20270101000300).
create function tap.browse(p_sub uuid, p_args text) returns jsonb language sql as $$
  select tap.as_role('authenticated', p_sub, 'select public.food_search_library('''', ' || p_args || ')') -> 'value';
$$;
select is(tap.titles(tap.browse(:a, '30, null'), 'recipes'), array['Zzsalata de linte', 'Zzsupa de linte'],
  'a cook time alone lists the recipes that match it, by title');
select is(tap.titles(tap.browse(:a, 'null, ''cheap'''), 'recipes'), array['Zzsalata de linte'],
  'a cost band alone lists the recipes that match it');
select is(tap.browse(:a, 'null, null') #>> '{error,code}', 'required', 'an empty query with no filter still needs a word');
select is(tap.browse(null, '30, null') #>> '{error,kind}', 'unauthenticated', 'a browse without an actor is refused');
select is(tap.as_role('anon', null, 'select public.food_search_library('''', 30, null)')->>'sqlstate', '42501',
  'T-020 anon cannot browse');
select is(tap.as_role('authenticated', :a, 'select public.food_search_library('''', -1, null)') #>> '{value,error,field}',
  'maxCookMinutes', 'a browse still checks its filters');

-- T-199: the title search uses the full-text index, under row-level security.
create function tap.plan_of(p_sub uuid, p_sql text) returns text language plpgsql as $$
declare v_line text; v_plan text := '';
begin
  perform set_config('request.jwt.claim.sub', p_sub::text, true);
  set local role authenticated;
  set local enable_seqscan = off;
  for v_line in execute 'explain ' || p_sql loop v_plan := v_plan || v_line || E'\n'; end loop;
  reset enable_seqscan;
  reset role;
  return v_plan;
end $$;
select matches(tap.plan_of(:a, $q$ select * from public.food_library_recipes x
    where x.search_words @@ to_tsquery('simple'::regconfig, 'linte:*') $q$),
  'food_library_recipes_search', 'T-199 the title search uses food_library_recipes_search');

-- food_meal_ideas: an empty day (remaining = limit), fullest first, other unit never returned.
select is(tap.titles(tap.ideas(:a, '2026-12-10', '500', 'kcal'), 'ideas'),
  array['Zztocana de vita', 'Zzsupa de linte', 'Zzsalata de linte', 'Zzapa cu lamaie'],
  'only kcal recipes within the remaining energy, fullest first (the limit itself fits)');
select is(tap.ideas(:a, '2026-12-10', '500', 'kcal') #>> '{value,otherUnitRecipes}', '1',
  'the kJ recipe is counted, not converted');
select is(tap.ideas(:a, '2026-12-10', '500', 'kcal') #>> '{value,remaining}', '500', 'an empty day keeps the whole limit');
select is(tap.titles(tap.ideas(:a, '2026-12-10', '1000', 'kJ'), 'ideas'), array['Zzorez cu lapte'],
  'a kJ limit returns only kJ recipes');

select is((select jsonb_agg(jsonb_build_array(x.v -> 'cookMinutes', x.v -> 'costLevel') order by x.o)
    from jsonb_array_elements(tap.ideas(:a, '2026-12-10', '500', 'kcal') #> '{value,ideas}') with ordinality x(v, o)
    where x.v ->> 'title' in ('Zztocana de vita', 'Zzsupa de linte')),
  '[[null, null], [30, "medium"]]'::jsonb, 'C-FO-63 each idea carries its cook time and cost level, null when empty');

-- The day total is subtracted; another account's day is not counted.
create function tap.eat(p_sub uuid, p_date text, p_kcal text, p_unit text default 'kcal') returns jsonb language sql as $$
  select tap.as_role('authenticated', p_sub, format('select public.food_save_entry(gen_random_uuid(), %L::jsonb)',
    jsonb_build_object('route', 'manual', 'foodName', 'Iaurt', 'labelEnergyValue', p_kcal, 'energyUnit', p_unit,
      'basis', 'per_100_g', 'portionQuantity', '100', 'journalDate', p_date, 'entryZone', 'Europe/Bucharest')));
$$;
select is(tap.eat(:a, '2026-12-10', '150') #>> '{value,ok}', 'true', 'precondition: the reader logged 150 kcal');
select is(tap.eat(:b, '2026-12-10', '5000') #>> '{value,ok}', 'true', 'precondition: the other account logged 5000 kcal');
select is(tap.ideas(:a, '2026-12-10', '500', 'kcal') #>> '{value,remaining}', '350',
  'remaining is the limit minus the own day total');
select is(tap.titles(tap.ideas(:a, '2026-12-10', '500', 'kcal'), 'ideas'),
  array['Zzsupa de linte', 'Zzsalata de linte', 'Zzapa cu lamaie'], 'the recipe above the remaining energy is left out');
select is(tap.ideas(:a, '2026-12-10', '100', 'kcal') #>> '{value,remaining}', '0', 'remaining is never negative');
select is(tap.titles(tap.ideas(:a, '2026-12-10', '100', 'kcal'), 'ideas'), array['Zzapa cu lamaie'],
  'over the limit only a recipe of 0 energy fits');
select is(tap.ideas(:a, '2026-12-10', '500', 'kJ') #> '{error}',
  '{"kind": "unit_mismatch", "energyUnit": "kJ", "otherUnit": "kcal"}'::jsonb,
  'BR-003 entries in the other unit answer unit_mismatch, nothing is converted');

-- Invalid input is typed (ADR-012).
select is(tap.ideas(:a, null, '500', 'kcal') #> '{error}',
  '{"kind": "invalid", "field": "journalDate", "code": "required"}'::jsonb, 'a missing date is invalid');
select is(tap.ideas(:a, '2026-12-10', '500', 'cal') #> '{error}',
  '{"kind": "invalid", "field": "energyUnit", "code": "required"}'::jsonb, 'a bad unit is invalid');
select is(tap.ideas(:a, '2026-12-10', '500', null) #>> '{error,field}', 'energyUnit', 'a missing unit is invalid');
select is(tap.ideas(:a, '2026-12-10', '-1', 'kcal') #> '{error}',
  '{"kind": "invalid", "field": "limitEnergy", "code": "required_non_negative"}'::jsonb, 'a negative limit is invalid');
select is(tap.ideas(:a, '2026-12-10', null, 'kcal') #>> '{error,field}', 'limitEnergy', 'a missing limit is invalid');
select is(tap.ideas(:a, '2026-12-10', q.v, 'kcal') #> '{error}',
  '{"kind": "invalid", "field": "limitEnergy", "code": "required_non_negative"}'::jsonb,
  'a non-finite limit is invalid (' || q.v || ')')
from (values ('NaN'), ('Infinity'), ('-Infinity')) q(v);

-- The fixed page size of 50 (a read bound).
insert into public.food_library_recipes (title, portions, energy_per_portion, energy_unit)
select 'Zzmulte ' || n, 1, 1, 'kcal' from generate_series(1, 55) n;
select is(jsonb_array_length(tap.search(:a, 'zzmulte') #> '{value,recipes}'), 50, 'a search answers at most 50 recipes');
update public.food_library_recipes set cook_minutes = 5 where title like 'Zzmulte %';
select is(jsonb_array_length(tap.browse(:a, '5, null') #> '{value,recipes}'), 50, 'a browse answers at most 50 recipes');
select is(jsonb_array_length(tap.ideas(:a, '2026-12-11', '500', 'kcal') #> '{value,ideas}'), 50,
  'the ideas answer at most 50 recipes');

select * from finish();
rollback;
