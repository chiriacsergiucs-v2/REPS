-- Exercise type and difficulty (F-007 Exercise library). Source: the owner's request of 2026-12-27
-- (docs/data-sources.md). Forward-only and additive (QG-10). A value the source lacks is null.

alter table public.strength_exercise_catalog
  add column category text constraint strength_exercise_catalog_category_check check (char_length(category) <= 40),
  add column difficulty text constraint strength_exercise_catalog_difficulty_check
    check (difficulty in ('beginner', 'intermediate', 'advanced')),
  add column mechanic text constraint strength_exercise_catalog_mechanic_check
    check (mechanic in ('compound', 'isolation')),
  add column force text constraint strength_exercise_catalog_force_check check (force in ('push', 'pull', 'static'));

create or replace function private.strength_exercise_catalog_upsert(p_rows jsonb)
returns integer language plpgsql set search_path = '' as $$
declare
  v_count integer;
begin
  insert into public.strength_exercise_catalog as c (source, source_code, name, name_source, equipment, aliases, muscles,
    secondary_muscles, category, difficulty, mechanic, force)
  select r.source, r."sourceCode", r.name, r."nameSource",
         array(select jsonb_array_elements_text(r.equipment)), r.aliases,
         array(select jsonb_array_elements_text(coalesce(r.muscles, '[]'))),
         array(select jsonb_array_elements_text(coalesce(r."secondaryMuscles", '[]'))),
         r.category, r.difficulty, r.mechanic, r.force
    from jsonb_to_recordset(p_rows) as r(source text, "sourceCode" text, name text, "nameSource" text, equipment jsonb,
      aliases text, muscles jsonb, "secondaryMuscles" jsonb, category text, difficulty text, mechanic text, force text)
  on conflict (source, source_code) do update set
    name = excluded.name, name_source = excluded.name_source, equipment = excluded.equipment,
    aliases = excluded.aliases, muscles = excluded.muscles, secondary_muscles = excluded.secondary_muscles,
    category = excluded.category, difficulty = excluded.difficulty, mechanic = excluded.mechanic,
    force = excluded.force;
  get diagnostics v_count = row_count;
  return v_count;
end $$;
