-- EFSA Dietary Reference Values (F-094 Nutrient details). Source: the owner's request of 2026-12-27 and Question 99;
-- re-use is authorised with EFSA named as the source (https://www.efsa.europa.eu/en/legalnotice, planning/legal.json).
-- Reference data every signed-in user reads, no client write policy, server-side load (PA-003, ADR-009).
-- Forward-only and additive (QG-10). `cells` holds EFSA's values unmodified; an empty cell means EFSA gives none.

create table public.food_reference_values (
  position   integer primary key,
  nutrient   text not null,
  population text not null,
  age_from   integer not null,
  age_to     integer not null,
  age_unit   text not null check (age_unit in ('mo', 'y')),
  sex        text not null,
  cells      jsonb not null check (jsonb_typeof(cells) = 'object')
);
alter table public.food_reference_values enable row level security;
revoke all on public.food_reference_values from anon, authenticated;
grant select on public.food_reference_values to authenticated;
create policy food_reference_values_read on public.food_reference_values
  for select to authenticated using (true);

-- The file is the whole table: a load replaces it.
create function private.food_reference_values_load(p_rows jsonb)
returns integer language plpgsql set search_path = '' as $$
declare
  v_count integer;
begin
  delete from public.food_reference_values where true;
  insert into public.food_reference_values (position, nutrient, population, age_from, age_to, age_unit, sex, cells)
  select t.n, t.row ->> 'Name', t.row ->> 'Target population', (t.row ->> 'From Age')::integer,
         (t.row ->> 'To Age')::integer, t.row ->> 'Age Unit', t.row ->> 'Sex',
         t.row - array['Name', 'Target population', 'From Age', 'To Age', 'Age Unit', 'Sex']
    from jsonb_array_elements(p_rows) with ordinality as t(row, n);
  get diagnostics v_count = row_count;
  return v_count;
end $$;
revoke all on function private.food_reference_values_load(jsonb) from public;
