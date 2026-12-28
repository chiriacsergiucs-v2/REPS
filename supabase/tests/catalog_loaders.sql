-- Test-gap catch-up, Tasks 985 and 987 to 993: the server-side loaders of the catalog data and who may read or write
-- their tables. Synthetic rows with made-up names only.
begin;
\ir _helpers.psql
select plan(14);

select tap.new_account('e9500000-0000-4000-8000-0000000000a1', 'loader-reader@example.test');

create function tap.who(p_role text, p_sql text) returns jsonb language sql as $$
  select tap.as_role(p_role, case when p_role = 'authenticated' then 'e9500000-0000-4000-8000-0000000000a1' end::uuid,
    p_sql);
$$;

select is(private.food_reference_values_load(
    '[{"Name":"Zz","Target population":"Zz","From Age":"1","To Age":"2","Age Unit":"y","Sex":"Both","AR":"1"},
      {"Name":"Zy","Target population":"Zz","From Age":"1","To Age":"2","Age Unit":"y","Sex":"Both","AR":""}]'), 2,
  'the reference values load');
select is(private.food_reference_values_load(
    '[{"Name":"Zx","Target population":"Zz","From Age":"3","To Age":"4","Age Unit":"mo","Sex":"Male","AR":"2"}]'), 1,
  'a second load');
select is((select array_agg(nutrient) from public.food_reference_values), array['Zx'], 'replaces the table');
select is((select cells from public.food_reference_values), '{"AR": "2"}'::jsonb, 'the values stay as given');

select lives_ok($$select private.strength_exercise_catalog_upsert(
  '[{"source":"open_exercise_atlas","sourceCode":"zz-load","name":"Zzincarcare","nameSource":"Zz load","equipment":[]}]')$$,
  'an exercise without type or instructions loads');
select is((select array[category, difficulty, mechanic, force] from public.strength_exercise_catalog
    where source_code = 'zz-load'), array[null, null, null, null]::text[], 'what the source lacks stays null');
select is((select instructions from public.strength_exercise_catalog where source_code = 'zz-load'), '{}'::text[],
  'no instructions is an empty list');

select is(private.strength_exercise_images_upsert(
  '[{"source":"open_exercise_atlas","sourceCode":"zz-load","position":1,"licence":"CC0","attribution":"Zz","sourceUrl":"https://example.test/a","bytes":"AQI="}]'),
  1, 'an exercise image loads');
select throws_ok($$select private.strength_exercise_images_upsert(
  '[{"source":"open_exercise_atlas","sourceCode":"zz-none","position":1,"licence":"CC0","attribution":"Zz","sourceUrl":"https://example.test/a","bytes":"AQI="}]')$$,
  '23503', null, 'an image of an unknown exercise is refused');

insert into public.food_catalog_products (source, source_code, name, fetched_at) values ('curated', 'zz-load', 'Zz', now());
select throws_ok($$update public.food_catalog_products set category = 'zz' where source_code = 'zz-load'$$,
  '23514', null, 'an unknown food category is refused');

select is(tap.who('authenticated', 'select count(*) from public.food_reference_values') ->> 'value', '1',
  'a signed-in user reads the reference values');
select is(tap.who('anon', 'select count(*) from public.food_reference_values') ->> 'sqlstate', '42501',
  'anon does not');
select is(tap.who('authenticated', 'delete from public.strength_exercise_images') ->> 'sqlstate', '42501',
  'no client writes an image');
select is(tap.who('authenticated', 'delete from public.food_images') ->> 'sqlstate', '42501',
  'no client writes a food image');

select * from finish();
rollback;
