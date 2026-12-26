-- Bounded search of the shared exercise catalog (Task 932; F-007 Exercise library). Sources: PA-003 (reference data
-- every signed-in user reads), ADR-009, ADR-012. Forward-only and additive (QG-10): one read function.
--
-- Matches the typed text inside the Romanian name, the source name and the search words, ignoring case and the Romanian
-- diacritics. At most 20 rows, names that start with the text first. A text under 2 characters matches nothing. Runs as
-- the caller, so the select policy of the catalog decides.

create function public.strength_search_exercise_catalog(p_query text)
returns jsonb language sql stable set search_path = '' as $$
  with q as (
    select replace(replace(replace(translate(lower(normalize(btrim(left(coalesce(p_query, ''), 200)), NFC)),
      'ăâîșşțţ', 'aaisstt'), '\', '\\'), '%', '\%'), '_', '\_') as text
  )
  select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'name', r.name, 'equipment', to_jsonb(r.equipment))
      order by r.later, r.name, r.id), '[]'::jsonb)
    from (select c.id, c.name, c.equipment,
                 translate(lower(normalize(c.name, NFC)), 'ăâîșşțţ', 'aaisstt') not like q.text || '%' as later
            from public.strength_exercise_catalog c, q
           where char_length(q.text) >= 2
             and translate(lower(normalize(c.name || ' ' || c.name_source || ' ' || coalesce(c.aliases, ''), NFC)),
                   'ăâîșşțţ', 'aaisstt') like '%' || q.text || '%'
           order by later, c.name, c.id limit 20) r;
$$;

-- Exposed function of this file (§4.8, D-438): last statement of the file.
grant execute on function public.strength_search_exercise_catalog(text) to authenticated;
