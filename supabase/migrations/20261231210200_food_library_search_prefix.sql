-- food_library_search_prefix (audit COR-4; C-FO-62; PF-069). The library search needed whole words and exact
-- diacritics. It now matches like food_search_catalog (20261231180000): each typed word as a prefix, as its Romanian
-- stem or as its irregular plural, without regard to case or Romanian diacritics. Forward-only (QG-10).

alter table public.food_library_recipes add column search_words tsvector not null generated always as (
  to_tsvector('simple'::regconfig, regexp_replace(
    translate(lower(normalize(title, NFC)), 'ăâîșşțţ', 'aaisstt'),
    '[^[:alnum:]]+', ' ', 'g'))) stored;
create index food_library_recipes_search on public.food_library_recipes using gin (search_words);
drop index public.food_library_recipes_title_search;

-- C-FO-62: same signature, answer, order, limit and typed errors as 20261231096710. A query with no letter or digit is
-- `query` / `required`, and one over 200 characters is `query` / `too_long`, as in food_search_catalog.
create or replace function public.food_search_library(p_query text, p_max_cook_minutes integer default null,
  p_max_cost_level text default null)
returns jsonb language plpgsql stable set search_path = '' as $$
declare
  v_words text;
begin
  if auth.uid() is null then return jsonb_build_object('ok', false, 'error', jsonb_build_object('kind', 'unauthenticated')); end if;
  if char_length(p_query) > 200 then
    return jsonb_build_object('ok', false, 'error',
      jsonb_build_object('kind', 'invalid', 'field', 'query', 'code', 'too_long'));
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
                    ' & ' order by n)
    into v_words
    from words;
  if v_words is null then
    return jsonb_build_object('ok', false, 'error',
      jsonb_build_object('kind', 'invalid', 'field', 'query', 'code', 'required'));
  end if;
  if p_max_cook_minutes < 0 then
    return jsonb_build_object('ok', false, 'error',
      jsonb_build_object('kind', 'invalid', 'field', 'maxCookMinutes', 'code', 'invalid'));
  end if;
  if p_max_cost_level not in ('cheap', 'medium', 'expensive') then
    return jsonb_build_object('ok', false, 'error',
      jsonb_build_object('kind', 'invalid', 'field', 'maxCostLevel', 'code', 'invalid'));
  end if;
  return jsonb_build_object('ok', true, 'value', jsonb_build_object('recipes', coalesce((
    select jsonb_agg(jsonb_build_object('id', r.id, 'title', r.title, 'portions', r.portions,
      'energyPerPortion', trim_scale(r.energy_per_portion)::text, 'energyUnit', r.energy_unit,
      'cookMinutes', r.cook_minutes, 'costLevel', r.cost_level,
      'steps', coalesce((select jsonb_agg(s.text order by s.position)
        from public.food_library_recipe_steps s where s.recipe_id = r.id), '[]'::jsonb),
      'ingredients', coalesce((select jsonb_agg(jsonb_build_object('foodName', i.food_name,
        'quantity', trim_scale(i.quantity)::text, 'measure', i.measure) order by i.position)
        from public.food_library_recipe_ingredients i where i.recipe_id = r.id), '[]'::jsonb))
      order by r.title, r.id)
    from (select * from public.food_library_recipes x
           where x.search_words @@ to_tsquery('simple'::regconfig, v_words)
             and (p_max_cook_minutes is null or x.cook_minutes <= p_max_cook_minutes)
             and (p_max_cost_level is null or array_position(array['cheap', 'medium', 'expensive'], x.cost_level)
                  <= array_position(array['cheap', 'medium', 'expensive'], p_max_cost_level))
           order by x.title, x.id limit 50) r), '[]'::jsonb)));
end $$;

-- Exposed functions of this group (§4.8, D-438): last statement of the file.
grant execute on function public.food_search_library(text, integer, text) to authenticated;
