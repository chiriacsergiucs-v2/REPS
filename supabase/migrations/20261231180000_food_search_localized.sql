-- Romanian search and more sources (F-005 Food catalog lookup by GTIN and name; F-007 Exercise library). Sources: the
-- owner's request and choices of 2026-12-26, ADR-009, ADR-012; contract C-FO-72. Forward-only (QG-10).
-- A row may carry `aliases`: other words that find it (the English name of a translated food, gym terms). The search
-- also matches Romanian word stems and a few irregular plurals, and orders by relevance instead of by name.

alter table public.food_catalog_products
  add column aliases text constraint food_catalog_products_aliases_check check (char_length(aliases) <= 2000);
drop index public.food_catalog_products_search;
alter table public.food_catalog_products drop column search_words;
alter table public.food_catalog_products add column search_words tsvector not null generated always as (
  to_tsvector('simple'::regconfig, regexp_replace(
    translate(lower(normalize(name || ' ' || coalesce(aliases, ''), NFC)), 'ăâîșşțţ', 'aaisstt'),
    '[^[:alnum:]]+', ' ', 'g'))) stored;
create index food_catalog_products_search on public.food_catalog_products using gin (search_words);

create or replace function private.food_catalog_upsert(p_rows jsonb)
returns integer language plpgsql set search_path = '' as $$
declare
  v_count integer;
begin
  insert into public.food_catalog_products as p (source, source_code, name, gtin, energy_kcal_per_100g,
    protein_per_100g, fat_per_100g, carbohydrate_per_100g, fetched_at, nutriscore_grade, verification, aliases)
  select r.source, r."sourceCode", r.name, r.gtin, r."energyKcalPer100g", r."proteinPer100g", r."fatPer100g",
         r."carbohydratePer100g", r."fetchedAt", r."nutriscoreGrade", r.verification, r.aliases
    from jsonb_to_recordset(p_rows) as r(source text, "sourceCode" text, name text, gtin text,
      "energyKcalPer100g" numeric, "proteinPer100g" numeric, "fatPer100g" numeric, "carbohydratePer100g" numeric,
      "fetchedAt" timestamptz, "nutriscoreGrade" text, verification text, aliases text)
  on conflict (source, source_code) do update set
    name = excluded.name, gtin = excluded.gtin, energy_kcal_per_100g = excluded.energy_kcal_per_100g,
    protein_per_100g = excluded.protein_per_100g, fat_per_100g = excluded.fat_per_100g,
    carbohydrate_per_100g = excluded.carbohydrate_per_100g, fetched_at = excluded.fetched_at,
    nutriscore_grade = excluded.nutriscore_grade, verification = excluded.verification, aliases = excluded.aliases;
  get diagnostics v_count = row_count;
  return v_count;
end $$;

-- C-FO-72: same signature, checks and answer as 20261231140300. Each typed word matches as a prefix, as its Romanian
-- stem or as its irregular plural. Order: all words whole, name starting with the first word, Romanian sources first,
-- known energy first, shorter name.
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
      'verification', r.verification)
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

-- Exercise catalog: two more sources and search words.
alter table public.strength_exercise_catalog
  drop constraint strength_exercise_catalog_source_check,
  add constraint strength_exercise_catalog_source_check
    check (source in ('open_exercise_atlas', 'movekit', 'free_exercise_db')),
  add column aliases text constraint strength_exercise_catalog_aliases_check check (char_length(aliases) <= 2000);

create or replace function private.strength_exercise_catalog_upsert(p_rows jsonb)
returns integer language plpgsql set search_path = '' as $$
declare
  v_count integer;
begin
  insert into public.strength_exercise_catalog as c (source, source_code, name, name_source, equipment, aliases)
  select r.source, r."sourceCode", r.name, r."nameSource",
         array(select jsonb_array_elements_text(r.equipment)), r.aliases
    from jsonb_to_recordset(p_rows) as r(source text, "sourceCode" text, name text, "nameSource" text, equipment jsonb,
      aliases text)
  on conflict (source, source_code) do update set
    name = excluded.name, name_source = excluded.name_source, equipment = excluded.equipment,
    aliases = excluded.aliases;
  get diagnostics v_count = row_count;
  return v_count;
end $$;
