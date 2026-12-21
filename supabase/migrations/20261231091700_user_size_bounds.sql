-- Upper bounds on user-supplied sizes and texts (Task 857, issue ledger A7-12; owner answer to Question 840): free text
-- at most 2,000 characters (the bound OPEN-401 already gives notes and comments), tag arrays at most 50 items, an energy
-- value at most 100,000 (kcal or kJ), a saved meal at most 100 lines (checked in food_save_saved_meal, see
-- 20261231091200). Forward-only and additive: table checks only, same pattern as 20261220000110_coaching_text_bounds.sql
-- (PA-021 option (a): when a stored row is over a bound the migration stops with a message and nothing is changed,
-- which needs an ADR, stop condition 7.2). The checks are the database floor (QG-13); the commands still answer a typed
-- `too_long` only where an earlier migration added it, and a direct over-bound write is a check violation. Refused,
-- never clamped (ADR-012).

do $$
begin
  if exists (select 1 from public.food_entries where not (food_name is null or char_length(food_name) <= 2000)) then
    raise exception 'food_entries has a row over the bound food_entries_food_name_max: an ADR is needed (PA-021, OPEN-401)';
  end if;
  if exists (select 1 from public.food_entries where not (label_energy_value <= 100000 and energy_value <= 100000)) then
    raise exception 'food_entries has a row over the bound food_entries_energy_max: an ADR is needed (PA-021, OPEN-401)';
  end if;
  if exists (select 1 from public.food_saved_meals where not (char_length(name) <= 2000)) then
    raise exception 'food_saved_meals has a row over the bound food_saved_meals_name_max: an ADR is needed (PA-021, OPEN-401)';
  end if;
  if exists (select 1 from public.food_saved_meal_lines where not (food_name is null or char_length(food_name) <= 2000)) then
    raise exception 'food_saved_meal_lines has a row over the bound food_saved_meal_lines_food_name_max: an ADR is needed (PA-021, OPEN-401)';
  end if;
  if exists (select 1 from public.food_saved_meal_lines where not (label_energy_value <= 100000 and energy_value <= 100000)) then
    raise exception 'food_saved_meal_lines has a row over the bound food_saved_meal_lines_energy_max: an ADR is needed (PA-021, OPEN-401)';
  end if;
  if exists (select 1 from public.strength_exercises where not (char_length(name) <= 2000)) then
    raise exception 'strength_exercises has a row over the bound strength_exercises_name_max: an ADR is needed (PA-021, OPEN-401)';
  end if;
  if exists (select 1 from public.strength_exercises where not (cardinality(equipment_needed) <= 50)) then
    raise exception 'strength_exercises has a row over the bound strength_exercises_equipment_needed_max: an ADR is needed (PA-021, OPEN-401)';
  end if;
  if exists (select 1 from public.strength_locations where not (char_length(name) <= 2000)) then
    raise exception 'strength_locations has a row over the bound strength_locations_name_max: an ADR is needed (PA-021, OPEN-401)';
  end if;
  if exists (select 1 from public.strength_locations where not (cardinality(equipment_tags) <= 50)) then
    raise exception 'strength_locations has a row over the bound strength_locations_equipment_tags_max: an ADR is needed (PA-021, OPEN-401)';
  end if;
  if exists (select 1 from public.strength_exercise_reminders where not (char_length(body) <= 2000)) then
    raise exception 'strength_reminders has a row over the bound strength_reminders_body_max: an ADR is needed (PA-021, OPEN-401)';
  end if;
  if exists (select 1 from public.identity_profiles where not (display_name is null or char_length(display_name) <= 2000)) then
    raise exception 'identity_profiles has a row over the bound identity_profiles_display_name_max: an ADR is needed (PA-021, OPEN-401)';
  end if;
  if exists (select 1 from public.consent_invitations where not (char_length(label) <= 2000)) then
    raise exception 'consent_invitations has a row over the bound consent_invitations_label_max: an ADR is needed (PA-021, OPEN-401)';
  end if;
  if exists (select 1 from public.coaching_session_notes where not (char_length(body) <= 2000)) then
    raise exception 'coaching_session_notes has a row over the bound coaching_session_notes_body_max: an ADR is needed (PA-021, OPEN-401)';
  end if;
end $$;

alter table public.food_entries
  add constraint food_entries_food_name_max check (food_name is null or char_length(food_name) <= 2000);
alter table public.food_entries
  add constraint food_entries_energy_max check (label_energy_value <= 100000 and energy_value <= 100000);
alter table public.food_saved_meals
  add constraint food_saved_meals_name_max check (char_length(name) <= 2000);
alter table public.food_saved_meal_lines
  add constraint food_saved_meal_lines_food_name_max check (food_name is null or char_length(food_name) <= 2000);
alter table public.food_saved_meal_lines
  add constraint food_saved_meal_lines_energy_max check (label_energy_value <= 100000 and energy_value <= 100000);
alter table public.strength_exercises
  add constraint strength_exercises_name_max check (char_length(name) <= 2000);
alter table public.strength_exercises
  add constraint strength_exercises_equipment_needed_max check (cardinality(equipment_needed) <= 50);
alter table public.strength_locations
  add constraint strength_locations_name_max check (char_length(name) <= 2000);
alter table public.strength_locations
  add constraint strength_locations_equipment_tags_max check (cardinality(equipment_tags) <= 50);
alter table public.strength_exercise_reminders
  add constraint strength_reminders_body_max check (char_length(body) <= 2000);
alter table public.identity_profiles
  add constraint identity_profiles_display_name_max check (display_name is null or char_length(display_name) <= 2000);
alter table public.consent_invitations
  add constraint consent_invitations_label_max check (char_length(label) <= 2000);
alter table public.coaching_session_notes
  add constraint coaching_session_notes_body_max check (char_length(body) <= 2000);
