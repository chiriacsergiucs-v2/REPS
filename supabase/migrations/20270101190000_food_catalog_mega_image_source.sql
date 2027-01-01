-- Store catalog, Mega Image (docs/superpowers/specs/2027-01-01-store-catalog-import-design.md; owner decision
-- 2027-01-01). Allows the source value `mega_image` for name-only rows. Forward-only and additive (QG-10).
alter table public.food_catalog_products
  drop constraint food_catalog_products_source_check,
  add constraint food_catalog_products_source_check
    check (source in ('open_food_facts', 'usda_fdc', 'curated', 'mega_image'));
