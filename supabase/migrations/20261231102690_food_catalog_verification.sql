-- Verification of a catalog product and the verified-only search (Task 269, PT-521; F-105 Verified-foods filter).
-- Owner answer to Question 120 (2026-12-17): verified = the Open Food Facts 'checked' state, no data-quality errors
-- and nutrition facts present. The import derives it; the only value is 'verified', anything else is null and an
-- unknown value is refused (QG-15). Forward-only (QG-10): existing rows stay null until the next import.

alter table public.food_catalog_products
  add column verification text
    constraint food_catalog_products_verification check (verification in ('verified'));

-- C-FO-72 gains p_verified_only, false by default, so a call without it answers as before. The two-argument function
-- is dropped first: kept beside the new one, such a call would match both.
drop function public.food_search_catalog(text, integer);

create function public.food_search_catalog(p_query text, p_limit integer, p_verified_only boolean default false)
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
      'carbohydratePer100g', trim_scale(r.carbohydrate_per_100g)::text, 'fetchedAt', r.fetched_at)
      order by r.name, r.id)
    from (select * from public.food_catalog_products x
           where x.search_words @@ to_tsquery('simple'::regconfig, v_words)
             and (not p_verified_only or x.verification = 'verified')
           order by x.name, x.id limit p_limit) r), '[]'::jsonb)));
end $$;

-- The import writes the column. `create or replace` keeps the revoked grant.
create or replace function private.food_catalog_upsert(p_rows jsonb)
returns integer language plpgsql set search_path = '' as $$
declare
  v_count integer;
begin
  insert into public.food_catalog_products as p (source, source_code, name, gtin, energy_kcal_per_100g,
    protein_per_100g, fat_per_100g, carbohydrate_per_100g, fetched_at, nutriscore_grade, verification)
  select r.source, r."sourceCode", r.name, r.gtin, r."energyKcalPer100g", r."proteinPer100g", r."fatPer100g",
         r."carbohydratePer100g", r."fetchedAt", r."nutriscoreGrade", r.verification
    from jsonb_to_recordset(p_rows) as r(source text, "sourceCode" text, name text, gtin text,
      "energyKcalPer100g" numeric, "proteinPer100g" numeric, "fatPer100g" numeric, "carbohydratePer100g" numeric,
      "fetchedAt" timestamptz, "nutriscoreGrade" text, verification text)
  on conflict (source, source_code) do update set
    name = excluded.name, gtin = excluded.gtin, energy_kcal_per_100g = excluded.energy_kcal_per_100g,
    protein_per_100g = excluded.protein_per_100g, fat_per_100g = excluded.fat_per_100g,
    carbohydrate_per_100g = excluded.carbohydrate_per_100g, fetched_at = excluded.fetched_at,
    nutriscore_grade = excluded.nutriscore_grade, verification = excluded.verification;
  get diagnostics v_count = row_count;
  return v_count;
end $$;

-- Exposed function of this group (§4.8, D-438): last statement of the file.
grant execute on function public.food_search_catalog(text, integer, boolean) to authenticated;
