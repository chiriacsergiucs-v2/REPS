-- More catalog information (F-005 Food catalog lookup by GTIN and name; F-007 Exercise library). Source: the owner's
-- choice of 2026-12-27. Forward-only and additive (QG-10). `facts` holds what a source states beyond energy and the
-- three macros: fibre, sugar, saturated fat and salt per 100 g, allergen codes, the ingredient text and portion
-- weights. A key the source lacks is absent, never zero (BR-008); no allergen listed does not mean none.

alter table public.food_catalog_products
  add column facts jsonb constraint food_catalog_products_facts_check
    check (jsonb_typeof(facts) = 'object' and pg_column_size(facts) <= 8000);

alter table public.strength_exercise_catalog
  add column muscles text[] not null default '{}',
  add column secondary_muscles text[] not null default '{}';

create or replace function private.food_catalog_upsert(p_rows jsonb)
returns integer language plpgsql set search_path = '' as $$
declare
  v_count integer;
begin
  insert into public.food_catalog_products as p (source, source_code, name, gtin, energy_kcal_per_100g,
    protein_per_100g, fat_per_100g, carbohydrate_per_100g, fetched_at, nutriscore_grade, verification, aliases,
    brand, facts)
  select r.source, r."sourceCode", r.name, r.gtin, r."energyKcalPer100g", r."proteinPer100g", r."fatPer100g",
         r."carbohydratePer100g", r."fetchedAt", r."nutriscoreGrade", r.verification, r.aliases, r.brand, r.facts
    from jsonb_to_recordset(p_rows) as r(source text, "sourceCode" text, name text, gtin text,
      "energyKcalPer100g" numeric, "proteinPer100g" numeric, "fatPer100g" numeric, "carbohydratePer100g" numeric,
      "fetchedAt" timestamptz, "nutriscoreGrade" text, verification text, aliases text, brand text, facts jsonb)
  on conflict (source, source_code) do update set
    name = excluded.name, gtin = excluded.gtin, energy_kcal_per_100g = excluded.energy_kcal_per_100g,
    protein_per_100g = excluded.protein_per_100g, fat_per_100g = excluded.fat_per_100g,
    carbohydrate_per_100g = excluded.carbohydrate_per_100g, fetched_at = excluded.fetched_at,
    nutriscore_grade = excluded.nutriscore_grade, verification = excluded.verification, aliases = excluded.aliases,
    brand = excluded.brand, facts = excluded.facts;
  get diagnostics v_count = row_count;
  return v_count;
end $$;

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
      'verification', r.verification, 'brand', r.brand, 'facts', r.facts)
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
    'nutriscoreGrade', r.nutriscore_grade, 'brand', r.brand, 'facts', r.facts));
end $$;

create or replace function private.strength_exercise_catalog_upsert(p_rows jsonb)
returns integer language plpgsql set search_path = '' as $$
declare
  v_count integer;
begin
  insert into public.strength_exercise_catalog as c (source, source_code, name, name_source, equipment, aliases, muscles,
    secondary_muscles)
  select r.source, r."sourceCode", r.name, r."nameSource",
         array(select jsonb_array_elements_text(r.equipment)), r.aliases,
         array(select jsonb_array_elements_text(coalesce(r.muscles, '[]'))),
         array(select jsonb_array_elements_text(coalesce(r."secondaryMuscles", '[]')))
    from jsonb_to_recordset(p_rows) as r(source text, "sourceCode" text, name text, "nameSource" text, equipment jsonb,
      aliases text, muscles jsonb, "secondaryMuscles" jsonb)
  on conflict (source, source_code) do update set
    name = excluded.name, name_source = excluded.name_source, equipment = excluded.equipment,
    aliases = excluded.aliases, muscles = excluded.muscles, secondary_muscles = excluded.secondary_muscles;
  get diagnostics v_count = row_count;
  return v_count;
end $$;

-- The exercise search (20261231200100) also answers the primary muscles.
create or replace function public.strength_search_exercise_catalog(p_query text)
returns jsonb language sql stable set search_path = '' as $$
  with q as (
    select replace(replace(replace(translate(lower(normalize(btrim(left(coalesce(p_query, ''), 200)), NFC)),
      'ăâîșşțţ', 'aaisstt'), '\', '\\'), '%', '\%'), '_', '\_') as text
  )
  select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'name', r.name, 'equipment', to_jsonb(r.equipment),
      'muscles', to_jsonb(r.muscles))
      order by r.later, r.name, r.id), '[]'::jsonb)
    from (select c.id, c.name, c.equipment, c.muscles,
                 translate(lower(normalize(c.name, NFC)), 'ăâîșşțţ', 'aaisstt') not like q.text || '%' as later
            from public.strength_exercise_catalog c, q
           where char_length(q.text) >= 2
             and translate(lower(normalize(c.name || ' ' || c.name_source || ' ' || coalesce(c.aliases, ''), NFC)),
                   'ăâîșşțţ', 'aaisstt') like '%' || q.text || '%'
           order by later, c.name, c.id limit 20) r;
$$;

-- Exposed functions of this group (§4.8, D-438): last statements of the file.
grant execute on function public.food_search_catalog(text, integer, boolean) to authenticated;
grant execute on function public.food_lookup_gtin(text) to authenticated;
grant execute on function public.strength_search_exercise_catalog(text) to authenticated;
