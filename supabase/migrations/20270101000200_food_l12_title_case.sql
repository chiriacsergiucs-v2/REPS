-- The L-12 import stored dish titles in capitals (F-128 In-app recipe library; UI audit 2027-01-01). They become sentence
-- case, as scripts/ops/import-l12-recipes.mjs now writes them. `source_code` keeps the printed title, so a new import
-- still matches its rows. Only titles with no lowercase letter change, so the file is safe to run on converted data.
-- Forward-only (QG-10).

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
