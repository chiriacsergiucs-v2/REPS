-- Sentence-case dish titles (migration 20270101000200, F-128 In-app recipe library; UI audit 2027-01-01). The migration
-- runs again here over rows stored in capitals: L-12 rows change, their `source_code` and every other row do not.
-- Synthetic accounts and titles only (FX-01).
begin;
\ir _helpers.psql
select plan(8);

select tap.new_account('e2820000-0000-4000-8000-0000000000a1', 'title-case@example.test');

insert into public.food_library_recipes (id, title, portions, energy_per_portion, energy_unit, source, source_code) values
  ('e2820000-0000-4000-8000-000000000001', 'ZZ SUPĂ DE ȘTEVIE', 4, 300, 'kcal', 'ro_army_l12', 'ZZ SUPĂ DE ȘTEVIE'),
  ('e2820000-0000-4000-8000-000000000002', 'ZZ ALTA SURSA', 4, 300, 'kcal', null, null);
insert into public.food_catalog_products (source, source_code, name, energy_kcal_per_100g, fetched_at) values
  ('curated', 'ro_army_l12:zz-1', 'ZZ PÂINE', 250, now()),
  ('curated', 'zz-other', 'ZZ MARCA', 250, now());
insert into public.food_recipes (id, client_id, name, copied_lines, created_operation_id, entry_zone, entry_date)
select ('e2820000-0000-4000-8000-00000000010' || n)::uuid, 'e2820000-0000-4000-8000-0000000000a1', v.name, v.lines,
  gen_random_uuid(), 'Europe/Bucharest', '2026-12-10'
from (values
  (1, 'ZZ SUPĂ DE ȘTEVIE', array['Apa']),
  (2, 'ZZ REȚETA MEA', array['Apa']),
  (3, 'ZZ SUPĂ DE ȘTEVIE', null::text[])) v(n, name, lines);

-- The statements of the migration, copied: the test container holds this folder only, and an applied migration never
-- changes (QG-10).
-- Unrenamed copies of a library recipe first, while they can still be told apart by the printed title. Revision and
-- `updated_at` stay, so a save in progress is not refused as stale.
update public.food_recipes r
   set name = upper(left(r.name, 1)) || lower(substr(r.name, 2))
 where r.copied_lines is not null and r.name = upper(r.name) and r.name <> lower(r.name)
   and exists (select 1 from public.food_library_recipes l
                where l.source = 'ro_army_l12' and btrim(l.source_code) = r.name);

update public.food_library_recipes
   set title = upper(left(title, 1)) || lower(substr(title, 2))
 where source = 'ro_army_l12' and title = upper(title) and title <> lower(title);

update public.food_catalog_products
   set name = upper(left(name, 1)) || lower(substr(name, 2))
 where source = 'curated' and source_code like 'ro\_army\_l12:%' and name = upper(name) and name <> lower(name);

select is((select title from public.food_library_recipes where id = 'e2820000-0000-4000-8000-000000000001'),
  'Zz supă de ștevie', 'a library title is in sentence case, diacritics kept');
select is((select source_code from public.food_library_recipes where id = 'e2820000-0000-4000-8000-000000000001'),
  'ZZ SUPĂ DE ȘTEVIE', 'the printed title stays as the source code, so an import still matches');
select is((select title from public.food_library_recipes where id = 'e2820000-0000-4000-8000-000000000002'),
  'ZZ ALTA SURSA', 'a recipe of another source is not changed');
select is((select name from public.food_catalog_products where source_code = 'ro_army_l12:zz-1'), 'Zz pâine',
  'an L-12 catalogue dish is in sentence case');
select is((select name from public.food_catalog_products where source_code = 'zz-other'), 'ZZ MARCA',
  'another catalogue row is not changed');
select is((select name from public.food_recipes where id = 'e2820000-0000-4000-8000-000000000101'), 'Zz supă de ștevie',
  'an unrenamed copy of a library recipe follows it');
select is((select revision from public.food_recipes where id = 'e2820000-0000-4000-8000-000000000101'), 1,
  'the copy keeps its revision');
select results_eq($$ select name from public.food_recipes
    where id in ('e2820000-0000-4000-8000-000000000102', 'e2820000-0000-4000-8000-000000000103') order by id $$,
  array['ZZ REȚETA MEA', 'ZZ SUPĂ DE ȘTEVIE'], 'a person''s own title is never changed');

select * from finish();
rollback;
