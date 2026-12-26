-- food_meal_ideas cook time and cost filters (Task 326; F-116), migration 20261231110000. No filter answers as before,
-- each filter, both with the remaining energy, and invalid values. Synthetic accounts and recipes only.
begin;
\ir _helpers.psql
select plan(12);

select tap.new_account('e3260000-0000-4000-8000-0000000000a1', 'ideas@example.test');
delete from public.food_library_recipes;
insert into public.food_library_recipes (title, portions, energy_per_portion, energy_unit, cook_minutes, cost_level) values
  ('Zzrapid', 1, 100, 'kcal', 10, 'cheap'), ('Zzmediu', 1, 200, 'kcal', 30, 'medium'),
  ('Zzscump', 1, 300, 'kcal', 60, 'expensive'), ('Zznecunoscut', 1, 50, 'kcal', null, null),
  ('Zzprea mare', 1, 900, 'kcal', 5, 'cheap');
create function tap.ideas(p_args text default '') returns jsonb language sql as $$
  select tap.as_role('authenticated', 'e3260000-0000-4000-8000-0000000000a1',
    'select public.food_meal_ideas(''2026-12-10'', 500, ''kcal''' || p_args || ')') -> 'value' $$;
create function tap.titles(p jsonb) returns text language sql as $$
  select coalesce(string_agg(x ->> 'title', ',' order by o), '')
  from jsonb_array_elements(p #> '{value,ideas}') with ordinality t(x, o) $$;

select is(tap.titles(tap.ideas()), 'Zzscump,Zzmediu,Zzrapid,Zznecunoscut', 'no filter: every idea that fits, fullest first');
select is(tap.titles(tap.ideas(', null, null')), tap.titles(tap.ideas()), 'null filters answer the same');
select is(tap.titles(tap.ideas(', 30')), 'Zzmediu,Zzrapid', 'time: at or under; unknown time does not match');
select is(tap.titles(tap.ideas(', 0')), '', 'zero minutes matches none');
select is(tap.titles(tap.ideas(', null, ''cheap''')), 'Zzrapid', 'cheap only, still within the remaining energy');
select is(tap.titles(tap.ideas(', null, ''medium''')), 'Zzmediu,Zzrapid', 'medium includes cheap');
select is(tap.titles(tap.ideas(', null, ''expensive''')), 'Zzscump,Zzmediu,Zzrapid', 'expensive includes all with a cost');
select is(tap.titles(tap.ideas(', 30, ''cheap''')), 'Zzrapid', 'both filters apply together');
select is(tap.ideas(', 30') #>> '{value,remaining}', '500', 'the remaining energy is unchanged by a filter');
select is(tap.ideas(', -1') #> '{error}', '{"kind": "invalid", "field": "maxCookMinutes", "code": "invalid"}'::jsonb,
  'a negative time is invalid');
select is(tap.ideas(', null, ''free''') #> '{error}', '{"kind": "invalid", "field": "maxCostLevel", "code": "invalid"}'::jsonb,
  'an unknown cost level is invalid');
select is(tap.as_role('anon', null, 'select public.food_meal_ideas(''2026-12-10'', 500, ''kcal'', 30, ''cheap'')')
  ->> 'sqlstate', '42501', 'anon cannot call it');

select * from finish();
rollback;
