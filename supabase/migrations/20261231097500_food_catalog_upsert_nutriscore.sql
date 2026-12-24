-- The catalog import writes the Nutri-Score grade (Task 256, PT-508; F-100, Question 119). The column of migration
-- 20261231094900 is filled from the Open Food Facts export column `nutriscore_grade`; a product without a grade stays
-- null. Same function and rights as 20261231094600: `create or replace` keeps the revoked grant. Forward-only (QG-10).

create or replace function private.food_catalog_upsert(p_rows jsonb)
returns integer language plpgsql set search_path = '' as $$
declare
  v_count integer;
begin
  insert into public.food_catalog_products as p (source, source_code, name, gtin, energy_kcal_per_100g,
    protein_per_100g, fat_per_100g, carbohydrate_per_100g, fetched_at, nutriscore_grade)
  select r.source, r."sourceCode", r.name, r.gtin, r."energyKcalPer100g", r."proteinPer100g", r."fatPer100g",
         r."carbohydratePer100g", r."fetchedAt", r."nutriscoreGrade"
    from jsonb_to_recordset(p_rows) as r(source text, "sourceCode" text, name text, gtin text,
      "energyKcalPer100g" numeric, "proteinPer100g" numeric, "fatPer100g" numeric, "carbohydratePer100g" numeric,
      "fetchedAt" timestamptz, "nutriscoreGrade" text)
  on conflict (source, source_code) do update set
    name = excluded.name, gtin = excluded.gtin, energy_kcal_per_100g = excluded.energy_kcal_per_100g,
    protein_per_100g = excluded.protein_per_100g, fat_per_100g = excluded.fat_per_100g,
    carbohydrate_per_100g = excluded.carbohydrate_per_100g, fetched_at = excluded.fetched_at,
    nutriscore_grade = excluded.nutriscore_grade;
  get diagnostics v_count = row_count;
  return v_count;
end $$;
