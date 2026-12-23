-- food_catalog_products and food_search_catalog (Task 248, PT-500; F-005 Food catalog lookup by GTIN and name).
-- Sources: Question 24 (Open Food Facts copy held here, never called by the client; ODbL attribution), Question 51 (a
-- food-owned table every signed-in user reads, no client write policy, filled by a server-side import), Question 53
-- (cites ADR-025), ADR-009 (authorization in the database), ADR-012 (errors are values), contract C-FO-72.
--
-- Public reference data, not journal data: no client_id and no health-consent condition (ADR-044 gates journals).
-- Structure only: no row is loaded here. A value the source does not give is null, never zero (BR-008). The columns
-- hold no contributor or user name of the source (Question 24).

create table public.food_catalog_products (
  id                    uuid primary key default gen_random_uuid(),
  source                text not null check (source in ('open_food_facts', 'usda_fdc', 'curated')),
  source_code           text not null check (char_length(btrim(source_code)) between 1 and 200),
  name                  text not null check (char_length(btrim(name)) between 1 and 2000),
  -- The source's digits are kept as they are; comparison uses the 14-digit form (F-005).
  gtin                  text check (gtin ~ '^([0-9]{8}|[0-9]{12,14})$'),
  -- `< 'Infinity'` also refuses NaN, which numeric sorts above it.
  energy_kcal_per_100g  numeric check (energy_kcal_per_100g >= 0 and energy_kcal_per_100g <= 100000),
  protein_per_100g      numeric check (protein_per_100g >= 0 and protein_per_100g < 'Infinity'),
  fat_per_100g          numeric check (fat_per_100g >= 0 and fat_per_100g < 'Infinity'),
  carbohydrate_per_100g numeric check (carbohydrate_per_100g >= 0 and carbohydrate_per_100g < 'Infinity'),
  fetched_at            timestamptz not null,
  -- The name's words, lower case and without Romanian diacritics, so "branza" finds "Brânză" (F-005). Punctuation is
  -- a space here as in the query, so "oetker" finds "Dr.Oetker" and "1.5" finds "1.5%".
  search_words          tsvector not null generated always as (
    to_tsvector('simple'::regconfig, regexp_replace(
      translate(lower(normalize(name, NFC)), 'ăâîșşțţ', 'aaisstt'), '[^[:alnum:]]+', ' ', 'g'))) stored,
  unique (source, source_code)
);
alter table public.food_catalog_products enable row level security;
create index food_catalog_products_search on public.food_catalog_products using gin (search_words);
grant select on public.food_catalog_products to authenticated;
create policy food_catalog_products_read on public.food_catalog_products
  for select to authenticated using (true);

-- C-FO-72 searchCatalog: every word of p_query must start a word of the name (index food_catalog_products_search).
-- A query under 2 letters or digits (never "every product") or over 10 words is `invalid`, and a limit outside 1..50 is
-- refused, never clamped. Runs as the caller, so the select policy decides.
create function public.food_search_catalog(p_query text, p_limit integer)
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
  return jsonb_build_object('ok', true, 'value', jsonb_build_object('products', coalesce((
    select jsonb_agg(jsonb_build_object('id', r.id, 'source', r.source, 'sourceCode', r.source_code, 'name', r.name,
      'gtin', r.gtin, 'energyKcalPer100g', trim_scale(r.energy_kcal_per_100g)::text,
      'proteinPer100g', trim_scale(r.protein_per_100g)::text, 'fatPer100g', trim_scale(r.fat_per_100g)::text,
      'carbohydratePer100g', trim_scale(r.carbohydrate_per_100g)::text, 'fetchedAt', r.fetched_at)
      order by r.name, r.id)
    from (select * from public.food_catalog_products x
           where x.search_words @@ to_tsquery('simple'::regconfig, v_words)
           order by x.name, x.id limit p_limit) r), '[]'::jsonb)));
end $$;

-- Exposed function of this group (§4.8, D-438): last statement of the file.
grant execute on function public.food_search_catalog(text, integer) to authenticated;
