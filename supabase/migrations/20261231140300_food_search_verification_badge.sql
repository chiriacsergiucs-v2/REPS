-- The catalog search answers each product's verification state (Task 270, PT-522; F-105 Verified-foods filter), for the
-- badge: 'verified' or null (migration 20261231102690). Forward-only and additive (QG-10): the body is the one of
-- 20261231120000 with one more key; the signature is unchanged and the previous client ignores the key.

create or replace function public.food_search_catalog(p_query text, p_limit integer, p_verified_only boolean default false)
returns jsonb language plpgsql stable set search_path = '' as $$
declare
  v_words text;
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
  select string_agg(w || ':*', ' & '), count(*), sum(char_length(w)) into v_words, v_count, v_length
    from regexp_split_to_table(
      translate(lower(normalize(coalesce(p_query, ''), NFC)), 'ăâîșşțţ', 'aaisstt'), '[^[:alnum:]]+') as w
   where w <> '';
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
      'verification', r.verification)
      order by r.name, r.id)
    from (select * from public.food_catalog_products x
           where x.search_words @@ to_tsquery('simple'::regconfig, v_words)
             and (not p_verified_only or x.verification = 'verified')
           order by x.name, x.id limit p_limit) r), '[]'::jsonb)));
end $$;

-- Exposed function of this group (§4.8, D-438): last statement of the file.
grant execute on function public.food_search_catalog(text, integer, boolean) to authenticated;
