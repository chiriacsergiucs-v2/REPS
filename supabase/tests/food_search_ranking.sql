-- Romanian catalog search (Task 941; F-005), migrations 20261231180000 and 20261231190000: Romanian word stems, the
-- irregular plurals, aliases and the order of the answer. Synthetic products only; each case has its own marker word.
begin;
\ir _helpers.psql
select plan(19);

select tap.new_account('e9410000-0000-4000-8000-0000000000a1', 'ranking-reader@example.test');
create function tap.row(p_code text, p_name text, p_source text default 'curated', p_energy text default '100',
                        p_aliases text default null) returns jsonb language sql as $$
  select jsonb_build_object('source', p_source, 'sourceCode', p_code, 'name', p_name, 'energyKcalPer100g', p_energy,
    'aliases', p_aliases, 'fetchedAt', '2026-12-01T00:00:00Z') $$;
-- The source codes of the answer, in the answer's order.
create function tap.found(p_query text) returns text language sql as $$
  select coalesce(string_agg(x.value ->> 'sourceCode', ',' order by x.position), '')
  from jsonb_array_elements(tap.as_role('authenticated', 'e9410000-0000-4000-8000-0000000000a1',
    format('select public.food_search_catalog(%L, 10)', p_query)) #> '{value,value,products}')
    with ordinality as x(value, position) $$;

select private.food_catalog_upsert(jsonb_build_array(
  tap.row('st-castravete', 'Castravete zzst'), tap.row('st-cartof', 'Cartof zzst'),
  tap.row('st-banana', 'Banană zzst'),
  tap.row('ir-mere', 'Mere zzone'), tap.row('ir-mar', 'Măr zztwo'),
  tap.row('ir-pere', 'Pere zzthree'), tap.row('ir-par', 'Păr zzfour'),
  tap.row('ir-ou', 'Ou zzfive'),
  tap.row('al-1', 'Zzalias fruct', p_aliases => 'zzaliasword'),
  tap.row('src-usda', 'Zzsrc a', 'usda_fdc'), tap.row('src-off', 'Zzsrc mediu', 'open_food_facts'),
  tap.row('src-curated', 'Zzsrc denumire lunga', 'curated'),
  tap.row('pos-later', 'A zzpos', 'curated'), tap.row('pos-first', 'Zzpos denumire lunga', 'usda_fdc'),
  tap.row('en-unknown', 'Zzen a', p_energy => null), tap.row('en-known', 'Zzen denumire'),
  tap.row('len-long', 'Zzlen abcdef'), tap.row('len-short', 'Zzlen ab'),
  tap.row('ex-stem', 'Cartof zzex'), tap.row('ex-exact', 'Cartofi zzex')));

-- Stems: the typed plural is not a prefix of the singular name.
select is(tap.found('castraveți zzst'), 'st-castravete', 'a plural finds the singular (castraveți)');
select is(tap.found('cartofi zzst'), 'st-cartof', 'a plural finds the singular (cartofi)');
select is(tap.found('banane zzst'), 'st-banana', 'a plural finds the singular, without diacritics (banane)');
-- Irregular plurals, both ways.
select is(tap.found('măr zzone'), 'ir-mere', 'măr finds mere');
select is(tap.found('mere zztwo'), 'ir-mar', 'mere finds măr');
select is(tap.found('păr zzthree'), 'ir-pere', 'păr finds pere');
select is(tap.found('pere zzfour'), 'ir-par', 'pere finds păr');
select is(tap.found('ouă zzfive'), 'ir-ou', 'ouă finds ou');
-- Aliases.
select is(tap.found('zzaliasword'), 'al-1', 'an alias finds the row');
select private.food_catalog_upsert(jsonb_build_array(tap.row('al-1', 'Zzalias fruct')));
select is(tap.found('zzaliasword'), '', 'an upsert without aliases removes them');
select is(tap.found('zzalias'), 'al-1', 'and the name still finds the row');
-- Order.
select is(tap.found('zzsrc'), 'src-curated,src-off,src-usda', 'Romanian sources rank first, whatever the length');
select is(tap.found('zzpos'), 'pos-first,pos-later', 'a name starting with the first word ranks before the source');
select is(tap.found('zzen'), 'en-known,en-unknown', 'known energy ranks before unknown');
select is(tap.found('zzlen'), 'len-short,len-long', 'then the shorter name');
select is(tap.found('cartofi zzex'), 'ex-exact,ex-stem', 'all words as typed rank before a stem match');
-- A Romanian form with no row finds nothing, and every typed word must match.
select is(tap.found('cartofi zzone'), '', 'every word must match');
select is(tap.found('CASTRAVEȚI, ZZST'), 'st-castravete', 'case, punctuation and diacritics are ignored');
select is(tap.found('mar zzfive'), '', 'the irregular plural is only its own pair');

select * from finish();
rollback;
