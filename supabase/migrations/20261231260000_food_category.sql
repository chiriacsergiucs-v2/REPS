-- Food category (F-005 Food catalog lookup by GTIN and name). Source: the owner's request of 2026-12-27
-- (docs/data-sources.md). Forward-only and additive (QG-10). Null when the source states no category.

alter table public.food_catalog_products
  add column category text constraint food_catalog_products_category_check
    check (category in ('dairy_eggs', 'meat', 'fish', 'vegetables', 'fruit', 'nuts_seeds', 'cereals', 'sweets',
      'salty_snacks', 'fats', 'sauces_soups_spices', 'drinks', 'alcohol', 'ready_meals', 'other'));

create or replace function private.food_catalog_upsert(p_rows jsonb)
returns integer language plpgsql set search_path = '' as $$
declare
  v_count integer;
begin
  insert into public.food_catalog_products as p (source, source_code, name, gtin, energy_kcal_per_100g,
    protein_per_100g, fat_per_100g, carbohydrate_per_100g, fetched_at, nutriscore_grade, verification, aliases,
    brand, facts, category)
  select r.source, r."sourceCode", r.name, r.gtin, r."energyKcalPer100g", r."proteinPer100g", r."fatPer100g",
         r."carbohydratePer100g", r."fetchedAt", r."nutriscoreGrade", r.verification, r.aliases, r.brand, r.facts,
         r.category
    from jsonb_to_recordset(p_rows) as r(source text, "sourceCode" text, name text, gtin text,
      "energyKcalPer100g" numeric, "proteinPer100g" numeric, "fatPer100g" numeric, "carbohydratePer100g" numeric,
      "fetchedAt" timestamptz, "nutriscoreGrade" text, verification text, aliases text, brand text, facts jsonb,
      category text)
  on conflict (source, source_code) do update set
    name = excluded.name, gtin = excluded.gtin, energy_kcal_per_100g = excluded.energy_kcal_per_100g,
    protein_per_100g = excluded.protein_per_100g, fat_per_100g = excluded.fat_per_100g,
    carbohydrate_per_100g = excluded.carbohydrate_per_100g, fetched_at = excluded.fetched_at,
    nutriscore_grade = excluded.nutriscore_grade, verification = excluded.verification, aliases = excluded.aliases,
    brand = excluded.brand, facts = excluded.facts, category = excluded.category;
  get diagnostics v_count = row_count;
  return v_count;
end $$;
