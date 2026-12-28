-- Stored catalog data becomes visible (F-005 Food catalog lookup by GTIN and name). Source: the owner's request of
-- 2026-12-27 (docs/data-sources.md). Forward-only and additive (QG-10). The search and barcode answers gain `category`;
-- `food_catalog_extras` answers one product's vitamins and minerals per 100 g and its photos with their credits.

create or replace function public.food_search_catalog(p_query text, p_limit integer, p_verified_only boolean default false)
returns jsonb language plpgsql stable set search_path = '' as $$
declare
  v_words text;
  v_exact text;
  v_first text;
  v_count integer;
  v_length integer;
begin
  if auth.uid() is null then
    return jsonb_build_object('ok', false, 'error', jsonb_build_object('kind', 'unauthenticated'));
  end if;
  if char_length(p_query) > 200 then
    return jsonb_build_object('ok', false,
      'error', jsonb_build_object('kind', 'invalid', 'field', 'query', 'code', 'too_long'));
  end if;
  with words as (
    select t.w, t.n,
           (select l from unnest(tsvector_to_array(to_tsvector('romanian'::regconfig, t.w))) l
             where char_length(l) >= 3 limit 1) as stem,
           case t.w when 'ou' then 'oua' when 'oua' then 'ou' when 'mar' then 'mere' when 'mere' then 'mar'
                    when 'par' then 'pere' when 'pere' then 'par' end as other
      from regexp_split_to_table(
        translate(lower(normalize(coalesce(p_query, ''), NFC)), 'ăâîșşțţ', 'aaisstt'), '[^[:alnum:]]+')
        with ordinality as t(w, n)
     where t.w <> '')
  select string_agg('(' || w || ':*' || coalesce(' | ' || stem || ':*', '') || coalesce(' | ' || other, '') || ')',
                    ' & ' order by n),
         string_agg(w, ' & ' order by n), (array_agg(w order by n))[1], count(*), sum(char_length(w))
    into v_words, v_exact, v_first, v_count, v_length
    from words;
  if v_words is null then
    return jsonb_build_object('ok', false,
      'error', jsonb_build_object('kind', 'invalid', 'field', 'query', 'code', 'required'));
  end if;
  if v_length < 2 then
    return jsonb_build_object('ok', false,
      'error', jsonb_build_object('kind', 'invalid', 'field', 'query', 'code', 'too_short'));
  end if;
  if v_count > 10 then
    return jsonb_build_object('ok', false,
      'error', jsonb_build_object('kind', 'invalid', 'field', 'query', 'code', 'too_many_words'));
  end if;
  if p_limit is null or p_limit < 1 or p_limit > 50 then
    return jsonb_build_object('ok', false,
      'error', jsonb_build_object('kind', 'invalid', 'field', 'limit', 'code', 'out_of_range'));
  end if;
  if p_verified_only is null then
    return jsonb_build_object('ok', false,
      'error', jsonb_build_object('kind', 'invalid', 'field', 'verifiedOnly', 'code', 'required'));
  end if;
  return jsonb_build_object('ok', true, 'value', jsonb_build_object('products', coalesce((
    select jsonb_agg(jsonb_build_object('id', r.id, 'source', r.source, 'sourceCode', r.source_code, 'name', r.name,
      'gtin', r.gtin, 'energyKcalPer100g', trim_scale(r.energy_kcal_per_100g)::text,
      'proteinPer100g', trim_scale(r.protein_per_100g)::text, 'fatPer100g', trim_scale(r.fat_per_100g)::text,
      'carbohydratePer100g', trim_scale(r.carbohydrate_per_100g)::text, 'fetchedAt', r.fetched_at,
      'nutriscoreGrade', r.nutriscore_grade,
      'verification', r.verification, 'brand', r.brand, 'facts', r.facts, 'category', r.category)
      order by r.position)
    from (select x.*, row_number() over (order by
               (x.search_words @@ to_tsquery('simple'::regconfig, v_exact)) desc,
               starts_with(translate(lower(normalize(x.name, NFC)), 'ăâîșşțţ', 'aaisstt'), v_first) desc,
               case x.source when 'curated' then 0 when 'open_food_facts' then 1 else 2 end,
               (x.energy_kcal_per_100g is null),
               char_length(x.name), x.name, x.id) as position
            from public.food_catalog_products x
           where x.search_words @@ to_tsquery('simple'::regconfig, v_words)
             and (not p_verified_only or x.verification = 'verified')
           order by position limit p_limit) r), '[]'::jsonb)));
end $$;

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
    'nutriscoreGrade', r.nutriscore_grade, 'brand', r.brand, 'facts', r.facts,
    'category', r.category));
end $$;

create function public.food_catalog_extras(p_id uuid)
returns jsonb language plpgsql stable set search_path = '' as $$
declare
  r public.food_catalog_products;
begin
  if auth.uid() is null then
    return jsonb_build_object('ok', false, 'error', jsonb_build_object('kind', 'unauthenticated'));
  end if;
  select * into r from public.food_catalog_products x where x.id = p_id;
  if not found then
    return jsonb_build_object('ok', false, 'error', jsonb_build_object('kind', 'not_found'));
  end if;
  return jsonb_build_object('ok', true, 'value', jsonb_build_object('micronutrients', r.micronutrients,
    'images', coalesce((
      select jsonb_agg(jsonb_build_object('licence', i.licence, 'attribution', i.attribution,
          'sourceUrl', i.source_url, 'data', translate(encode(i.bytes, 'base64'), E'\n', ''))
          order by i.position)
        from public.food_images i
       where i.source = r.source and i.source_code = r.source_code), '[]'::jsonb)));
end $$;

-- Exposed functions of this group (§4.8, D-438): last statements of the file.
revoke all on function public.food_catalog_extras(uuid) from public, anon;
grant execute on function public.food_search_catalog(text, integer, boolean) to authenticated;
grant execute on function public.food_lookup_gtin(text) to authenticated;
grant execute on function public.food_catalog_extras(uuid) to authenticated;
