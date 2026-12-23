-- food_match_text (Task 264, PT-516; PF-013). Sources: Questions 24, 51 and 56; ADR-009, ADR-012; contract C-FO-80.
-- A free description is matched word by word against the catalog names with Postgres full-text search, configuration
-- `romanian`. Nothing is stored, written or logged: the function is volatile so the API takes it by POST only (QG-05), runs as the caller (the select policy of
-- food_catalog_products decides) and raises no error that would quote the description (QG-05).

-- Lower case, Romanian diacritics removed and punctuation as a space, on both sides, as in food_search_catalog.
create index food_catalog_products_match on public.food_catalog_products using gin (
  (to_tsvector('romanian'::regconfig, regexp_replace(
    translate(lower(normalize(name, NFC)), 'ăâîșşțţ', 'aaisstt'), '[^[:alnum:]]+', ' ', 'g'))));

-- One line per distinct word, in the order written, with at most 5 products (shortest name first). A word that matches
-- nothing, has under 2 characters, has no letter or is a joining word is listed in `unmatched`, never guessed. Over 500 characters or 20 words is refused, never cut. A null nutrient stays null (BR-008).
create function public.food_match_text(p_description text)
returns jsonb language plpgsql volatile set search_path = '' as $$
declare
  v_words text[];
  v_word text;
  v_query tsquery;
  v_products jsonb;
  v_lines jsonb := '[]'::jsonb;
  v_unmatched jsonb := '[]'::jsonb;
begin
  if auth.uid() is null then
    return jsonb_build_object('ok', false, 'error', jsonb_build_object('kind', 'unauthenticated'));
  end if;
  if char_length(p_description) > 500 then
    return jsonb_build_object('ok', false,
      'error', jsonb_build_object('kind', 'invalid', 'field', 'description', 'code', 'too_long'));
  end if;
  select array_agg(t.w order by t.first) into v_words
    from (select s.w, min(s.n) as first
            from regexp_split_to_table(lower(normalize(coalesce(p_description, ''), NFC)), '[^[:alnum:]]+')
                 with ordinality as s(w, n)
           where s.w <> ''
           group by s.w) t;
  if v_words is null then
    return jsonb_build_object('ok', false,
      'error', jsonb_build_object('kind', 'invalid', 'field', 'description', 'code', 'required'));
  end if;
  if cardinality(v_words) > 20 then
    return jsonb_build_object('ok', false,
      'error', jsonb_build_object('kind', 'invalid', 'field', 'description', 'code', 'too_many_words'));
  end if;
  foreach v_word in array v_words loop
    v_products := null;
    -- The `romanian` configuration ships no stop word list, so the joining words are named here; "ou" (egg) stays.
    if char_length(v_word) >= 2 and v_word ~ '[[:alpha:]]'
       and translate(v_word, 'ăâîșşțţ', 'aaisstt') not in ('cu', 'de', 'si', 'in', 'la', 'pe', 'un', 'din', 'sau', 'fara') then
      v_query := plainto_tsquery('romanian'::regconfig, translate(v_word, 'ăâîșşțţ', 'aaisstt'));
      if numnode(v_query) > 0 then
        select jsonb_agg(jsonb_build_object('id', r.id, 'source', r.source, 'sourceCode', r.source_code,
                 'name', r.name, 'gtin', r.gtin, 'energyKcalPer100g', trim_scale(r.energy_kcal_per_100g)::text,
                 'proteinPer100g', trim_scale(r.protein_per_100g)::text,
                 'fatPer100g', trim_scale(r.fat_per_100g)::text,
                 'carbohydratePer100g', trim_scale(r.carbohydrate_per_100g)::text, 'fetchedAt', r.fetched_at)
                 order by char_length(r.name), r.name, r.id)
          into v_products
          from (select * from public.food_catalog_products x
                 where to_tsvector('romanian'::regconfig, regexp_replace(
                         translate(lower(normalize(x.name, NFC)), 'ăâîșşțţ', 'aaisstt'), '[^[:alnum:]]+', ' ', 'g'))
                       @@ v_query
                 order by char_length(x.name), x.name, x.id limit 5) r;
      end if;
    end if;
    if v_products is null then
      v_unmatched := v_unmatched || to_jsonb(v_word);
    else
      v_lines := v_lines || jsonb_build_object('word', v_word, 'products', v_products);
    end if;
  end loop;
  return jsonb_build_object('ok', true, 'value', jsonb_build_object('lines', v_lines, 'unmatched', v_unmatched));
end $$;

-- Exposed function of this group (§4.8, D-438): last statement of the file.
grant execute on function public.food_match_text(text) to authenticated;
