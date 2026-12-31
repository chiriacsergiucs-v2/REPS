-- Audit (database, 2026-12-31): `food_meal_plan_items_days` fired the whole plan sync once for every changed item, so
-- re-saving a full plan rewrote its day items thousands of times. The deferred firings now sync each plan once per
-- transaction. The marker is transaction-local, and an immediate trigger clears it on every later change of the plan's
-- items, so a change after an early firing (`set constraints ... immediate`) still syncs. Forward-only (QG-10).

create or replace function private.food_meal_plan_items_sync() returns trigger language plpgsql security definer
set search_path = '' as $$
declare
  v_plan uuid := case when tg_op = 'DELETE' then old.plan_id else new.plan_id end;
  v_marker text := 'reps.synced_plan_' || replace(v_plan::text, '-', '');
begin
  if current_setting(v_marker, true) is distinct from '1' then
    perform private.sync_plan_day_items(v_plan);
    perform set_config(v_marker, '1', true);
  end if;
  return null;
end $$;

create function private.food_meal_plan_items_unsynced() returns trigger language plpgsql set search_path = '' as $$
begin
  perform set_config('reps.synced_plan_'
    || replace((case when tg_op = 'DELETE' then old.plan_id else new.plan_id end)::text, '-', ''), '', true);
  return null;
end $$;
revoke execute on function private.food_meal_plan_items_unsynced() from public, anon, authenticated;

-- Triggers of one event fire by name: this one sorts before `food_meal_plan_items_days`.
create trigger food_meal_plan_items_clear_days
  after insert or delete or update of weekday, meal_slot_id, recipe_id, food_id on public.food_meal_plan_items
  for each row execute function private.food_meal_plan_items_unsynced();
