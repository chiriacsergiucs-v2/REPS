-- The write half of the catalog import (Task 249, PT-501; F-005): one idempotent upsert per (source, source_code).
-- Sources: Questions 24, 51, 55. It takes rows already in the catalog's own shape; reading a provider's dump and
-- mapping its field names is the import job, which is not built (it waits for a hosted project, Question 33).
-- In `private` with no grant: only the database owner runs it, never an API role. A row that breaks a table check
-- fails the whole call; nothing is repaired or dropped silently (QG-15). Returns the number of rows written.

create function private.food_catalog_upsert(p_rows jsonb)
returns integer language plpgsql set search_path = '' as $$
declare
  v_count integer;
begin
  insert into public.food_catalog_products as p (source, source_code, name, gtin, energy_kcal_per_100g,
    protein_per_100g, fat_per_100g, carbohydrate_per_100g, fetched_at)
  select r.source, r."sourceCode", r.name, r.gtin, r."energyKcalPer100g", r."proteinPer100g", r."fatPer100g",
         r."carbohydratePer100g", r."fetchedAt"
    from jsonb_to_recordset(p_rows) as r(source text, "sourceCode" text, name text, gtin text,
      "energyKcalPer100g" numeric, "proteinPer100g" numeric, "fatPer100g" numeric, "carbohydratePer100g" numeric,
      "fetchedAt" timestamptz)
  on conflict (source, source_code) do update set
    name = excluded.name, gtin = excluded.gtin, energy_kcal_per_100g = excluded.energy_kcal_per_100g,
    protein_per_100g = excluded.protein_per_100g, fat_per_100g = excluded.fat_per_100g,
    carbohydrate_per_100g = excluded.carbohydrate_per_100g, fetched_at = excluded.fetched_at;
  get diagnostics v_count = row_count;
  return v_count;
end $$;
revoke execute on function private.food_catalog_upsert(jsonb) from public;
