-- Shared exercise catalog with its equipment (F-007 Exercise library, F-052 Equipment profiles by training location).
-- Sources: owner decision 2026-12-26 (reverses the "start empty" answer of 2026-12-15 for the shared catalog), PA-003
-- (reference data every signed-in user reads, no client write policy, server-side import), ADR-009. A person's own
-- exercises stay in `strength_exercises`; nothing is copied into them. Forward-only and additive (QG-10).

create table public.strength_exercise_catalog (
  id          uuid primary key default gen_random_uuid(),
  source      text not null check (source in ('open_exercise_atlas')),
  source_code text not null check (char_length(btrim(source_code)) between 1 and 200),
  name        text not null check (char_length(btrim(name)) between 1 and 200),
  name_source text not null check (char_length(btrim(name_source)) between 1 and 200),
  equipment   text[] not null,
  unique (source, source_code)
);
alter table public.strength_exercise_catalog enable row level security;
grant select on public.strength_exercise_catalog to authenticated;
create policy strength_exercise_catalog_read on public.strength_exercise_catalog
  for select to authenticated using (true);

create function private.strength_exercise_catalog_upsert(p_rows jsonb)
returns integer language plpgsql set search_path = '' as $$
declare
  v_count integer;
begin
  insert into public.strength_exercise_catalog as c (source, source_code, name, name_source, equipment)
  select r.source, r."sourceCode", r.name, r."nameSource",
         array(select jsonb_array_elements_text(r.equipment))
    from jsonb_to_recordset(p_rows) as r(source text, "sourceCode" text, name text, "nameSource" text, equipment jsonb)
  on conflict (source, source_code) do update set
    name = excluded.name, name_source = excluded.name_source, equipment = excluded.equipment;
  get diagnostics v_count = row_count;
  return v_count;
end $$;
revoke all on function private.strength_exercise_catalog_upsert(jsonb) from public;
