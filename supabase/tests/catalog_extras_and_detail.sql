-- Stored catalog data becomes visible: food_catalog_extras and the category in the food reads (migration
-- 20261231370000), strength_get_catalog_exercise and the catalog link of an own exercise (20261231380000).
-- Synthetic rows with made-up names only.
begin;
\ir _helpers.psql
select plan(16);

select tap.new_account('e9490000-0000-4000-8000-0000000000a1', 'extras-reader@example.test');
\set me '''e9490000-0000-4000-8000-0000000000a1'''

create function tap.me(p_expr text) returns jsonb language sql as $$
  select tap.as_role('authenticated', 'e9490000-0000-4000-8000-0000000000a1', 'select ' || p_expr) -> 'value';
$$;

insert into public.food_catalog_products (id, source, source_code, name, gtin, fetched_at, category, micronutrients)
  values ('e9490000-0000-4000-8000-0000000000f1', 'curated', 'x-1', 'Zzextra', '00012345678912', now(), null,
    '{"calcium_mg": 12}');
insert into public.food_images (source, source_code, position, licence, attribution, source_url, bytes)
  values ('curated', 'x-1', 1, 'CC0', 'Autor sintetic', 'https://example.test/p', '\x0102'::bytea);

select is(tap.as_role('anon', null, 'select public.food_catalog_extras(gen_random_uuid())')->>'sqlstate', '42501',
  'anon cannot read extras');
select is(tap.me('public.food_catalog_extras(gen_random_uuid())') #>> '{error,kind}', 'not_found',
  'an unknown product is not found');
select is(tap.me($$public.food_catalog_extras('e9490000-0000-4000-8000-0000000000f1')$$)
  #>> '{value,micronutrients,calcium_mg}', '12', 'the micronutrients are answered');
select is(tap.me($$public.food_catalog_extras('e9490000-0000-4000-8000-0000000000f1')$$)
  #>> '{value,images,0,data}', 'AQI=', 'the image is base64');
select is(tap.me($$public.food_catalog_extras('e9490000-0000-4000-8000-0000000000f1')$$)
  #>> '{value,images,0,attribution}', 'Autor sintetic', 'the credit comes with it');
select ok((tap.me($$public.food_search_catalog('zzextra', 5)$$) #> '{value,products,0}') ? 'category',
  'search answers the category key');
select ok((tap.me($$public.food_lookup_gtin('00012345678912')$$) #> '{value}') ? 'category',
  'the barcode lookup answers it');

insert into public.strength_exercise_catalog (id, source, source_code, name, name_source, equipment, instructions)
  values ('e9490000-0000-4000-8000-0000000000e1', 'open_exercise_atlas', 'x-ex', 'Zzexercitiu', 'Zzexercise', '{}', array['Pasul unu']);

select is(tap.as_role('anon', null, 'select public.strength_get_catalog_exercise(gen_random_uuid())')->>'sqlstate',
  '42501', 'anon cannot read an exercise');
select is(tap.me($$public.strength_get_catalog_exercise('e9490000-0000-4000-8000-0000000000e1')$$) #>> '{instructions,0}',
  'Pasul unu', 'the instructions are answered');
select is(tap.me('public.strength_get_catalog_exercise(gen_random_uuid())'), 'null'::jsonb, 'an unknown id answers null');

create function tap.create_ex(p_op uuid, p_name text, p_catalog uuid) returns jsonb language sql as $$
  select tap.me(format('public.strength_create_exercise(%L::uuid, %L::text, %L::uuid)', p_op, p_name, p_catalog));
$$;
select is(tap.create_ex(gen_random_uuid(), 'Zzfara', gen_random_uuid()) #>> '{error,field}', 'catalogExerciseId',
  'an unknown catalog row is refused');
select is(tap.create_ex(gen_random_uuid(), 'Zzpropriu', null) #>> '{ok}', 'true', 'an own exercise without a row');
select is(tap.create_ex(gen_random_uuid(), 'Zzpropriu', 'e9490000-0000-4000-8000-0000000000e1') #>> '{value,created}',
  'false', 'picking the same name returns the existing exercise');
select is((select catalog_exercise_id from public.strength_exercises where client_id = :me and name = 'Zzpropriu'),
  'e9490000-0000-4000-8000-0000000000e1'::uuid, 'and links it to the picked row');
select is(tap.as_role('authenticated', :me, $$select to_jsonb(catalog_exercise_id) from public.strength_my_exercises where name = 'Zzpropriu'$$) -> 'value',
  to_jsonb('e9490000-0000-4000-8000-0000000000e1'::text), 'the list answers the link');

update public.strength_exercises set name = 'Zzaltceva', name_key = 'zzaltceva' where client_id = :me and name = 'Zzpropriu';
select is((select catalog_exercise_id from public.strength_exercises where client_id = :me and name = 'Zzaltceva'), null,
  'a rename drops the catalog link');

select * from finish();
rollback;
