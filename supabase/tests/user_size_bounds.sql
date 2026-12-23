-- Size bounds (Task 857, ledger A7-12; Question 840): the table CHECKs of 20261231091700 and the typed `invalid`
-- answers of 20261231091800 and 20261231091200. Free text at most 2,000 characters, energy at most 100,000, tag and
-- label arrays at most 50 items, a saved meal at most 100 lines. A refusal is never clamped and stores nothing.
-- Comment and reminder bounds of 20261220000110 are in coaching_text_bounds.sql. Synthetic accounts only (FX-01, FX-04).
begin;
\ir _helpers.psql
\ir _coaching_fixture.psql
select plan(41);

create function tap.cmd(p_sub uuid, p_fn text, p_args text) returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.%I(gen_random_uuid(), %s)', p_fn, p_args)) $$;
create function tap.err(p_sub uuid, p_fn text, p_args text) returns text language sql as $$
  select concat_ws('/', r #>> '{error,field}', r #>> '{error,code}') from tap.cmd(p_sub, p_fn, p_args) r $$;
create function tap.state(p_sql text) returns text language plpgsql as $$
begin execute p_sql; return 'ok'; exception when others then return sqlstate; end $$;
create function tap.line(p_name text, p_v text, p_p text default '100') returns jsonb language sql as $$
  select jsonb_build_object('foodName', p_name, 'labelEnergyValue', p_v, 'energyUnit', 'kcal', 'basis', 'per_100_g',
    'preparationState', 'not_stated', 'portionQuantity', p_p) $$;
create function tap.entry(p_name text, p_v text, p_p text default '100', p_basis text default 'per_100_g') returns jsonb
language sql as $$
  select tap.line(p_name, p_v, p_p) || jsonb_build_object('route', 'manual', 'basis', p_basis,
    'journalDate', '2026-12-07', 'entryZone', 'Europe/Bucharest') $$;
create function tap.tags(p_n int) returns jsonb language sql as $$
  select jsonb_agg('t' || i) from generate_series(1, p_n) i $$;
\set long 'repeat(''a'', 2001)'
\set ex '''7e0e0000-0000-4000-8000-0000000000c2'''

-- Rows to bound, made through the commands.
select is(tap.cmd(:c2, 'strength_create_location', quote_literal('Sala')) #>> '{ok}', 'true', 'control: a location');
create temp table loc as select id from public.strength_locations where client_id = :c2;
grant select on loc to authenticated;
select is(tap.cmd(:c2, 'strength_save_reminder', format('%L::uuid, 0, %L', :ex, repeat('a', 2000))) #>> '{ok}', 'true',
  'a reminder of exactly 2,000 characters passes');

-- Typed answers.
select is(tap.err(:c2, 'strength_create_exercise', 'repeat(''a'', 2001)'), 'name/too_long', 'an exercise name of 2,001 is too_long');
select is(tap.cmd(:c2, 'strength_create_exercise', 'repeat(''b'', 2000)') #>> '{ok}', 'true', '2,000 characters pass');
select is(tap.err(:c2, 'strength_rename_exercise', format('%L::uuid, 1, %s', :ex, :'long')), 'name/too_long', 'a rename to 2,001 is too_long');
select is(tap.err(:c2, 'strength_create_location', :'long'), 'name/too_long', 'a location name of 2,001 is too_long');
select is(tap.err(:c2, 'strength_save_reminder', format('%L::uuid, 1, %s', :ex, :'long')), 'body/too_long', 'a reminder of 2,001 is too_long');
select is(tap.err(:c2, 'strength_set_exercise_equipment', format('%L::uuid, 1, %L::jsonb', :ex, tap.tags(51))), 'tags/too_many',
  '51 exercise tags are too_many');
select is(tap.err(:c2, 'strength_set_location_equipment', format('%L::uuid, 1, %L::jsonb', (select id from loc), tap.tags(51))),
  'tags/too_many', '51 location tags are too_many');
select is(tap.cmd(:c2, 'strength_set_location_equipment', format('%L::uuid, 1, %L::jsonb', (select id from loc), tap.tags(50))) #>> '{ok}',
  'true', '50 location tags pass');
select is(tap.err(:t, 'consent_create_invitation', :'long'), 'label/too_long', 'an invitation label of 2,001 is too_long');
select is(tap.err(:c2, 'identity_update_display_name', :'long'), 'displayName/too_long', 'a display name of 2,001 is too_long');
select is(tap.err(:t, 'coaching_publish_note', format('%L::uuid, 1, %s', tap.s('c2', 8), :'long')), 'body/too_long',
  'a note of 2,001 is too_long');
create temp table note as select (tap.publish(:t, gen_random_uuid(), tap.s('c2', 8), 1, 'Bine') #>> '{value,id}')::uuid as id;
grant select on note to authenticated;
select is(tap.err(:t, 'coaching_edit_note', format('%L::uuid, 1, %s', (select id from note), :'long')), 'body/too_long',
  'a note edit to 2,001 is too_long');

select is(tap.err(:c3, 'food_save_entry', format('%L::jsonb', tap.entry(repeat('a', 2001), '60'))), 'foodName/too_long',
  'a food name of 2,001 is too_long');
select is(tap.err(:c3, 'food_save_entry', format('%L::jsonb', tap.entry('x', '100001'))), 'labelEnergyValue/too_large',
  'a label energy of 100,001 is too_large');
select is(tap.err(:c3, 'food_save_entry', format('%L::jsonb', tap.entry('x', '60000', '2', 'per_serving'))), 'energyValue/too_large',
  'a computed energy above 100,000 is too_large');
select is(tap.cmd(:c3, 'food_save_entry', format('%L::jsonb', tap.entry(repeat('a', 2000), '100000'))) #>> '{ok}', 'true',
  'a 2,000-character name with energy 100,000 passes');
select is(tap.err(:c3, 'food_save_personal_food', format('%L::jsonb', jsonb_build_object('name', repeat('a', 2001)))),
  'name/too_long', 'a personal food name of 2,001 is too_long');
select is(tap.err(:c3, 'food_save_routine_item', format('%L::jsonb', jsonb_build_object('foodName', repeat('a', 2001)))),
  'foodName/too_long', 'a routine item name of 2,001 is too_long');
select is(tap.err(:c3, 'food_report_catalog_issue', format('%L::jsonb', jsonb_build_object('description', repeat('a', 2001)))),
  'description/too_long', 'a report description of 2,001 is too_long');
select is(tap.err(:c3, 'food_save_meal_labels', format('%L::jsonb', jsonb_build_object('labels', tap.tags(51), 'baseRevision', 0))),
  'labels/too_many', '51 meal labels are too_many');
select is(tap.err(:c3, 'food_save_saved_meal', format('%L::jsonb', jsonb_build_object('name', repeat('a', 2001),
  'lines', jsonb_build_array(tap.line('x', '60'))))), 'name/too_long', 'a saved meal name of 2,001 is too_long');
select is(tap.err(:c3, 'food_save_saved_meal', format('%L::jsonb', jsonb_build_object('name', 'x', 'lines',
  (select jsonb_agg(tap.line('x', '60')) from generate_series(1, 101))))), 'lines/too_many', '101 saved meal lines are too_many');
select is((select count(*) from public.food_saved_meals where client_id = :c3), 0::bigint, 'the refused saves stored no meal');
select is(tap.cmd(:c3, 'food_save_saved_meal', format('%L::jsonb', jsonb_build_object('name', 'x', 'lines',
  (select jsonb_agg(tap.line('x', '60')) from generate_series(1, 100))))) #>> '{ok}', 'true', '100 saved meal lines pass');
select is(tap.err(:c3, 'food_save_saved_meal', format('%L::jsonb', jsonb_build_object('name', 'y',
  'lines', jsonb_build_array(tap.line(repeat('a', 2001), '60'))))), 'foodName/too_long', 'a saved meal line name of 2,001 is too_long');
select is((select count(*) from public.food_personal_foods where client_id = :c3)
  + (select count(*) from public.food_routine_items where client_id = :c3)
  + (select count(*) from public.food_catalog_issue_reports where client_id = :c3)
  + (select count(*) from public.food_meal_labels where client_id = :c3), 0::bigint, 'the refused commands stored nothing');

-- The CHECKs under the commands, as the table owner (23514).
select is(tap.state(q), '23514', 'CHECK refuses: ' || what) from (values
  ('food entry name', 'update public.food_entries set food_name = repeat(''a'', 2001) where client_id = ''7e000000-0000-4000-8000-0000000000c3'''),
  ('food entry energy', 'update public.food_entries set energy_value = 100001 where client_id = ''7e000000-0000-4000-8000-0000000000c3'''),
  ('saved meal name', 'update public.food_saved_meals set name = repeat(''a'', 2001)'),
  ('saved meal line name', 'update public.food_saved_meal_lines set food_name = repeat(''a'', 2001)'),
  ('saved meal line energy', 'update public.food_saved_meal_lines set energy_value = 100001'),
  ('exercise name', 'update public.strength_exercises set name = repeat(''a'', 2001)'),
  ('exercise tags', 'update public.strength_exercises set equipment_needed = array_fill(''t''::text, array[51])'),
  ('location name', 'update public.strength_locations set name = repeat(''a'', 2001)'),
  ('location tags', 'update public.strength_locations set equipment_tags = array_fill(''t''::text, array[51])'),
  ('reminder body', 'update public.strength_exercise_reminders set body = repeat(''a'', 2001)'),
  ('display name', 'update public.identity_profiles set display_name = repeat(''a'', 2001)'),
  ('invitation label', 'update public.consent_invitations set label = repeat(''a'', 2001)'),
  ('note body', 'update public.coaching_session_notes set body = repeat(''a'', 2001)')) v(what, q);

select * from finish();
rollback;
