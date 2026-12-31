-- Plan day sync once per plan and transaction (audit 2026-12-31), migration 20261231950000. A probe trigger counts the
-- day item rows the sync writes. Synthetic accounts only (FX-01).
begin;
\ir _helpers.psql
\ir _coaching_fixture.psql
select plan(8);

create temp table x as select
  (tap.call(:c3, format('select public.food_save_personal_food(gen_random_uuid(), %L::jsonb)',
    jsonb_build_object('name', 'Orez', 'basis', 'per_100_g', 'energyUnit', 'kcal', 'energyValue', '100',
      'entryZone', 'Europe/Bucharest'))) #>> '{value,id}')::uuid as food,
  (tap.call(:c3, 'select public.food_save_meal_slots(gen_random_uuid(), ''{}''::jsonb)')
    #>> '{value,slots,0,id}')::uuid as slot;
create temp table lentil as select (tap.call(:c3, format('select public.food_save_personal_food(gen_random_uuid(), %L::jsonb)',
  jsonb_build_object('name', 'Linte', 'basis', 'per_100_g', 'energyUnit', 'kcal', 'energyValue', '100',
    'entryZone', 'Europe/Bucharest'))) #>> '{value,id}')::uuid as food;

create temp table writes (n int);
create function tap.count_write() returns trigger language plpgsql security definer as $$
begin insert into pg_temp.writes values (1); return null; end $$;
create trigger tap_count_write after insert on public.food_plan_day_items
  for each row execute function tap.count_write();

create function tap.it(p_day int) returns jsonb language sql as $$
  select jsonb_build_object('weekday', p_day, 'mealSlotId', slot, 'foodId', food, 'portion', '100') from x;
$$;
create temp table p as select (tap.call(:c3, format('select public.food_save_plan(gen_random_uuid(), %L::jsonb)',
  jsonb_build_object('weekStart', '2026-12-28', 'items', jsonb_build_array(tap.it(1), tap.it(2), tap.it(3)))))
  #>> '{value,id}')::uuid as id;
-- Only a generated plan is synced; the sync reads the source when the constraint fires.
update public.food_meal_plans set source = 'generator' where id = (select id from p);
create function tap.days() returns text language sql as $$
  select string_agg(d.day || ' ' || i.label, ', ' order by d.day, i.position)
    from public.food_plan_day_items i join public.food_plan_days d on d.id = i.day_id
   where i.plan_id = (select id from p);
$$;

select is((select count(*)::int from writes), 0, 'the sync is deferred');
set constraints all immediate;
select is((select count(*)::int from writes), 3, 'three changed items sync the plan once, not once each');
select is(tap.days(), '2026-12-28 Orez, 2026-12-29 Orez, 2026-12-30 Orez', 'one planned meal per item');

-- A change after the early firing clears the marker, so it syncs again.
update public.food_meal_plan_items set food_id = (select food from lentil)
 where plan_id = (select id from p) and weekday = 1;
select is(tap.days(), '2026-12-28 Linte, 2026-12-29 Orez, 2026-12-30 Orez', 'an update after the firing syncs again');
delete from public.food_meal_plan_items where plan_id = (select id from p) and weekday = 3;
select is(tap.days(), '2026-12-28 Linte, 2026-12-29 Orez', 'a delete after the firing syncs again');

-- Deferred again: rewriting every item ends with the same day items, written once.
set constraints all deferred;
truncate writes;
update public.food_meal_plan_items set food_id = food_id where plan_id = (select id from p);
select is((select count(*)::int from writes), 0, 'the rewrite waits for the constraint');
set constraints all immediate;
select is(tap.days(), '2026-12-28 Linte, 2026-12-29 Orez', 'a full re-save keeps the same day items');
select is((select count(*)::int from writes), 2, 'and writes each once');

select * from finish();
rollback;
