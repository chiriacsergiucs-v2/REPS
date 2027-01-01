-- Editing and deleting a hand-added checklist item (migration 20270102300000). Synthetic accounts only (FX-01).
begin;
\ir _helpers.psql
\ir _coaching_fixture.psql
select plan(6);

create temp table i as select (tap.call(:c3, format('select public.food_add_plan_day_item(gen_random_uuid(), %L::jsonb)',
  jsonb_build_object('date', '2026-12-28', 'kind', 'meal', 'label', 'Apa'))) #>> '{value,id}')::uuid as id;
create function tap.edit(p_rev int, p_label text) returns text language sql as $$
  select format('select public.food_update_plan_day_item(gen_random_uuid(), %L::jsonb)',
    jsonb_build_object('itemId', (select id from pg_temp.i), 'baseRevision', p_rev, 'label', p_label)) $$;
create function tap.remove(p_rev int) returns text language sql as $$
  select format('select public.food_delete_plan_day_item(gen_random_uuid(), %L::jsonb)',
    jsonb_build_object('itemId', (select id from pg_temp.i), 'baseRevision', p_rev)) $$;

select is(tap.call(:c1, tap.edit(1, 'Altceva')) #>> '{error,kind}', 'not_found', 'another account cannot edit');
select is(tap.call(:c1, tap.remove(1)) #>> '{error,kind}', 'not_found', 'another account cannot delete');
select is(tap.call(:c3, tap.edit(1, '  Bea apa ')) #>> '{value,label}', 'Bea apa', 'the owner renames it, trimmed');
select is(tap.call(:c3, tap.remove(1)) #>> '{error,kind}', 'stale_revision', 'an old revision is refused');
select is(tap.call(:c3, tap.remove(2)) #>> '{ok}', 'true', 'the owner deletes it');
select is((select count(*)::int from public.food_plan_day_items where id = (select id from i)), 0, 'and it is gone');

select * from finish();
rollback;
