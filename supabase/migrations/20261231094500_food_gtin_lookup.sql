-- food_lookup_gtin (Task 252, PT-504; PF-003, F-005). Sources: Questions 24 and 51, ADR-009, ADR-012, contract C-FO-73.
-- Codes compare in the 14-digit form, so a UPC-A and its EAN-13 with a leading zero are one code, while a GTIN-14 of
-- another packaging level stays distinct (F-005). The check digit is validated by the client model before the call.

create index food_catalog_products_gtin on public.food_catalog_products ((lpad(gtin, 14, '0'))) where gtin is not null;

-- One product, or `not_found`. Where two sources hold the code, the first by source and source code answers.
create function public.food_lookup_gtin(p_gtin text)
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
    'carbohydratePer100g', trim_scale(r.carbohydrate_per_100g)::text, 'fetchedAt', r.fetched_at));
end $$;

-- Exposed function of this group (§4.8, D-438): last statement of the file.
grant execute on function public.food_lookup_gtin(text) to authenticated;
