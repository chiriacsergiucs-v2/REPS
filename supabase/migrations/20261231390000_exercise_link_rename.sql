-- An own exercise that is renamed no longer describes the catalog movement it was picked from (F-007 Exercise library).
-- Forward-only and additive (QG-10). A trigger, so every write path that changes the name key is covered.
create function private.strength_unlink_renamed_exercise() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.name_key is distinct from old.name_key then
    new.catalog_exercise_id := null;
  end if;
  return new;
end $$;

create trigger strength_exercises_unlink_renamed before update of name_key on public.strength_exercises
  for each row execute function private.strength_unlink_renamed_exercise();
