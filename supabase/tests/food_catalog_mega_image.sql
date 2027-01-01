-- Store catalog, Mega Image (migration 20270101190000): the source value is allowed, a name-only row needs no barcode,
-- and an unknown source is refused. Synthetic rows only (FX-01).
begin;
\ir _helpers.psql
select plan(3);

insert into public.food_catalog_products (source, source_code, name, gtin, energy_kcal_per_100g, fetched_at)
  values ('mega_image', 'sintetic-mega-1', 'Produs sintetic', null, 540, now());
select is((select count(*) from public.food_catalog_products where source = 'mega_image' and gtin is null), 1::bigint,
  'a name-only Mega Image row is stored');
select throws_ok(
  $$insert into public.food_catalog_products (source, source_code, name, fetched_at)
    values ('sintetic_nou', 'sintetic-x', 'Produs', now())$$,
  '23514', null, 'an unknown source is refused');
select is((select count(*) from public.food_catalog_products where source = 'curated' and source_code like 'sintetic%'), 0::bigint,
  'synthetic rows do not leak into other sources');

select * from finish();
rollback;
