-- The barcode lookup answers the product's Nutri-Score grade (Task 257; F-100, Question 119), as the catalog search does
-- since 20261231120000: the column of 20261231094900, null when the source has none (BR-008). Forward-only and additive
-- (QG-10): the body is the one of 20261231094500 with one more key; the signature is unchanged and the previous client
-- ignores the key.

create or replace function public.food_lookup_gtin(p_gtin text)
returns jsonb language plpgsql stable set search_path = '' as $$
declare
  r public.food_catalog_products;
begin
  if auth.uid() is null then
    return jsonb_build_object('ok', false, 'error', jsonb_build_object('kind', 'unauthenticated'));
  end if;
  if p_gtin is null or p_gtin !~ '^([0-9]{8}|[0-9]{12,14})$' then
    return jsonb_build_object('ok', false,
      'error', jsonb_build_object('kind', 'invalid', 'field', 'code', 'code', 'bad_format'));
  end if;
  select * into r from public.food_catalog_products x
   where x.gtin is not null and lpad(x.gtin, 14, '0') = lpad(p_gtin, 14, '0')
   order by x.source, x.source_code limit 1;
  if not found then
    return jsonb_build_object('ok', false, 'error', jsonb_build_object('kind', 'not_found'));
  end if;
  return jsonb_build_object('ok', true, 'value', jsonb_build_object('id', r.id, 'source', r.source,
    'sourceCode', r.source_code, 'name', r.name, 'gtin', r.gtin,
    'energyKcalPer100g', trim_scale(r.energy_kcal_per_100g)::text,
    'proteinPer100g', trim_scale(r.protein_per_100g)::text, 'fatPer100g', trim_scale(r.fat_per_100g)::text,
    'carbohydratePer100g', trim_scale(r.carbohydrate_per_100g)::text, 'fetchedAt', r.fetched_at,
    'nutriscoreGrade', r.nutriscore_grade));
end $$;

-- Exposed function of this group (§4.8, D-438): last statement of the file.
grant execute on function public.food_lookup_gtin(text) to authenticated;
