-- Routine suggestions (Task 195, PT-256; PF-114; C-FO-36 food_confirm_suggestion, C-FO-37 food_skip_suggestion),
-- migration 20261222020200. A confirm writes one ordinary entry and the state `confirmed`, once per operation id (a
-- changed payload is operation_conflict); a skip is a `skipped` row and differs from no row; an answered date, an
-- inactive item and a day outside the weekday set are refused and write nothing; unconfirmed suggestions are absent from
-- food_day_totals; both tables are owner-only (a trainer with a grant and another account read nothing, BR-025);
-- anon is refused. Items are placed as the owner would store them (the item editor is Task 197, food_save_routine_item).
-- Synthetic accounts only (FX-01, FX-02): c3 owns the items and shares nutrition with trainer T.
begin;
\ir _helpers.psql
\ir _coaching_fixture.psql
select plan(44);

select tap.new_account_without_consent('7e000000-0000-4000-8000-0000000000d1', 'routine-noconsent@example.test');
\set nc '''7e000000-0000-4000-8000-0000000000d1'''
\set a  '''e1950000-0000-4000-8000-0000000000a1'''
\set b  '''e1950000-0000-4000-8000-0000000000a2'''
\set x  '''e1950000-0000-4000-8000-0000000000a3'''
\set y  '''e1950000-0000-4000-8000-0000000000a4'''

-- A: yogurt 60 kcal per 100 g x 150 g = 90 kcal, due Monday and Wednesday. B: inactive, due every day.
-- X: another account's item. Y: the account without consent.
insert into public.food_routine_items (id, client_id, food_name, label_energy_value, energy_unit, basis,
  portion_quantity, weekdays, active, created_operation_id) values
  (:a, '7e000000-0000-4000-8000-0000000000c3', 'Iaurt natural', 60, 'kcal', 'per_100_g', 150, '{1,3}', true, gen_random_uuid()),
  (:b, '7e000000-0000-4000-8000-0000000000c3', 'Ovăz', 80, 'kcal', 'per_100_g', 50, '{1,2,3,4,5,6,7}', false, gen_random_uuid()),
  (:x, '7e000000-0000-4000-8000-0000000000c4', 'Pâine', 250, 'kcal', 'per_100_g', 40, '{1}', true, gen_random_uuid()),
  (:y, :nc, 'Iaurt natural', 60, 'kcal', 'per_100_g', 150, '{1}', true, gen_random_uuid());

create function tap.confirm(p_sub uuid, p_op uuid, p_item uuid, p_date text) returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.food_confirm_suggestion(%L::uuid, %L::uuid, %L::date, %L)',
    p_op, p_item, p_date, 'Europe/Bucharest'));
$$;
create function tap.skip(p_sub uuid, p_op uuid, p_item uuid, p_date text) returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.food_skip_suggestion(%L::uuid, %L::uuid, %L::date)', p_op, p_item, p_date));
$$;
create function tap.states(p_client uuid) returns bigint language sql as $$
  select count(*) from public.food_suggestion_states where client_id = p_client $$;
create function tap.entries(p_client uuid) returns bigint language sql as $$
  select count(*) from public.food_entries where client_id = p_client $$;
create temp table base_counts as select tap.states('7e000000-0000-4000-8000-0000000000c3') as states,
  tap.entries('7e000000-0000-4000-8000-0000000000c3') as entries;

-- Authorization first.
select is(tap.as_role('anon', null, format($$ select public.food_confirm_suggestion(gen_random_uuid(), %L::uuid,
  '2026-12-21'::date, 'Europe/Bucharest') $$, :a))->>'sqlstate', '42501', 'T-020 an anonymous confirm is refused');
select is(tap.as_role('anon', null, format($$ select public.food_skip_suggestion(gen_random_uuid(), %L::uuid,
  '2026-12-21'::date) $$, :a))->>'sqlstate', '42501', 'T-020 an anonymous skip is refused');
select is(tap.as_role('anon', null, 'select count(*) from public.food_routine_items')->>'sqlstate', '42501',
  'T-020 anon reads no routine item');
select is(tap.as_role('anon', null, 'select count(*) from public.food_suggestion_states')->>'sqlstate', '42501',
  'T-020 anon reads no suggestion state');
select is(tap.confirm(null, '7e195000-0000-4000-8000-000000000001', :a, '2026-12-21') #>> '{error,kind}', 'unauthenticated',
  'C-FO-36 a confirm without a signed-in actor is refused');
select is(tap.confirm(:nc, '7e195000-0000-4000-8000-000000000002', :y, '2026-12-21') #>> '{error,kind}', 'consent_required',
  'C-FO-36 without a health consent the confirm answers consent_required');
select is(tap.entries(:nc), 0::bigint, 'C-FO-36 the consent gate wrote no entry');

-- Confirm: one ordinary entry (route manual) and the state confirmed.
create temp table c1 as select tap.confirm(:c3, '7e195000-0000-4000-8000-000000000010', :a, '2026-12-21') as r;
select is((select r #>> '{value,state}' from c1), 'confirmed', 'C-FO-36 a confirm answers state confirmed');
select is((select jsonb_build_object('route', r #>> '{value,entry,route}', 'energy', r #>> '{value,entry,energyValue}',
             'date', r #>> '{value,entry,journalDate}', 'name', r #>> '{value,entry,foodName}') from c1),
  '{"route": "manual", "energy": "90", "date": "2026-12-21", "name": "Iaurt natural"}'::jsonb,
  'C-FO-36 the entry holds the template''s values: 60 kcal per 100 g x 150 g = 90 kcal on the date');
select is((select count(*) from public.food_entries where id = (select (r #>> '{value,entry,id}')::uuid from c1)
           and client_id = '7e000000-0000-4000-8000-0000000000c3'), 1::bigint, 'C-FO-36 one entry is stored');
select is((select jsonb_build_object('state', state, 'linked', entry_id = (select (r #>> '{value,entry,id}')::uuid from c1))
           from public.food_suggestion_states where item_id = :a and suggestion_date = '2026-12-21'),
  '{"state": "confirmed", "linked": true}'::jsonb, 'C-FO-36 the state row is confirmed and names the entry');
select is((select count(*) from public.measurement_events where event_type = 'food_entry_created'
           and entry_id = (select (r #>> '{value,entry,id}')::uuid from c1) and attrs = '{"route": "manual"}'::jsonb),
  1::bigint, 'C-FO-36 one food_entry_created event');

-- Same operation id: written once; a changed payload is a conflict.
select is(tap.confirm(:c3, '7e195000-0000-4000-8000-000000000010', :a, '2026-12-21'), (select r from c1),
  'T-023 BR-019 a retry with the same operation id answers the first result');
select is(tap.entries('7e000000-0000-4000-8000-0000000000c3'), (select entries from base_counts) + 1,
  'T-023 the retry wrote no second entry');
select is(tap.confirm(:c3, '7e195000-0000-4000-8000-000000000010', :a, '2026-12-28') #>> '{error,kind}', 'operation_conflict',
  'T-026 the same id with another date is operation_conflict');
select is(tap.states('7e000000-0000-4000-8000-0000000000c3'), (select states from base_counts) + 1,
  'T-026 the conflict stored no state');

-- An answered date is refused, confirmed or skipped, and writes nothing.
select is(tap.confirm(:c3, '7e195000-0000-4000-8000-000000000011', :a, '2026-12-21') #> '{error}',
  '{"kind": "invalid", "field": "date", "code": "already_decided"}'::jsonb, 'C-FO-36 a confirmed date is already_decided');
select is(tap.skip(:c3, '7e195000-0000-4000-8000-000000000012', :a, '2026-12-21') #>> '{error,code}', 'already_decided',
  'C-FO-37 a skip of a confirmed date is already_decided');

-- Skip: a skipped row, no entry.
select is(tap.skip(:c3, '7e195000-0000-4000-8000-000000000013', :a, '2026-12-23') #> '{value}',
  jsonb_build_object('state', 'skipped', 'itemId', :a::uuid, 'date', '2026-12-23'), 'C-FO-37 a skip answers state skipped');
select is((select jsonb_build_object('state', state, 'entry', entry_id) from public.food_suggestion_states
           where item_id = :a and suggestion_date = '2026-12-23'), '{"state": "skipped", "entry": null}'::jsonb,
  'C-FO-37 AC 2 the skip is a skipped row without an entry');
select is((select count(*) from public.food_suggestion_states where item_id = :a and suggestion_date = '2026-12-28'), 0::bigint,
  'AC 2 an unanswered date has no row, which differs from a skipped one');
select is(tap.entries('7e000000-0000-4000-8000-0000000000c3'), (select entries from base_counts) + 1,
  'C-FO-37 the skip wrote no entry');
select is(tap.confirm(:c3, '7e195000-0000-4000-8000-000000000014', :a, '2026-12-23') #>> '{error,code}', 'already_decided',
  'C-FO-36 a confirm of a skipped date is already_decided');
select is(tap.skip(:c3, '7e195000-0000-4000-8000-000000000013', :a, '2026-12-23') #>> '{value,state}', 'skipped',
  'BR-019 a retry of the skip answers the first result');
select is(tap.states('7e000000-0000-4000-8000-0000000000c3'), (select states from base_counts) + 2, 'the retry stored no second state');

-- Not due: a day outside the weekday set, an inactive item; a missing or another account's item; no date; a bad zone.
select is(tap.confirm(:c3, '7e195000-0000-4000-8000-000000000020', :a, '2026-12-22') #> '{error}',
  '{"kind": "invalid", "field": "date", "code": "not_due"}'::jsonb, 'C-FO-36 a Tuesday is not in the weekday set');
select is(tap.skip(:c3, '7e195000-0000-4000-8000-000000000021', :a, '2026-12-22') #>> '{error,code}', 'not_due',
  'C-FO-37 a skip on a day outside the weekday set is refused');
select is(tap.confirm(:c3, '7e195000-0000-4000-8000-000000000022', :b, '2026-12-21') #>> '{error,code}', 'not_due',
  'C-FO-36 an inactive item is refused');
select is(tap.skip(:c3, '7e195000-0000-4000-8000-000000000023', :b, '2026-12-21') #>> '{error,code}', 'not_due',
  'C-FO-37 an inactive item cannot be skipped');
select is(tap.confirm(:c3, '7e195000-0000-4000-8000-000000000024', :x, '2026-12-21') #> '{error}', '{"kind": "not_found"}'::jsonb,
  'T-187 another account''s item is not_found');
select is(tap.skip(:c3, '7e195000-0000-4000-8000-000000000025', gen_random_uuid(), '2026-12-21') #> '{error}',
  '{"kind": "not_found"}'::jsonb, 'T-187 a missing item is not_found, as another account''s');
select is(tap.confirm(:c3, '7e195000-0000-4000-8000-000000000026', :a, null) #>> '{error,code}', 'required',
  'C-FO-36 a confirm without a date is invalid');
select is(tap.as_role('authenticated', '7e000000-0000-4000-8000-0000000000c3', $$ select public.food_confirm_suggestion(
  '7e195000-0000-4000-8000-000000000027', 'e1950000-0000-4000-8000-0000000000a1', '2026-12-28', 'Nowhere/Land') $$)
  #>> '{value,error,code}', 'unknown_zone', 'C-FO-36 an unknown zone is invalid');
select is(jsonb_build_object('states', tap.states('7e000000-0000-4000-8000-0000000000c3'),
  'entries', tap.entries('7e000000-0000-4000-8000-0000000000c3')),
  (select jsonb_build_object('states', states + 2, 'entries', entries + 1) from base_counts),
  'C-FO-36 C-FO-37 every refusal wrote nothing: only the one confirm and the one skip are stored');

-- AC 3: unconfirmed suggestions never enter the day totals. A is due 28 Dec (Monday) and unanswered; 23 Dec is skipped.
select is(tap.call(:c3, $$ select count(*) from public.food_day_totals where journal_date in ('2026-12-23', '2026-12-28') $$),
  '0', 'AC 3 an unanswered and a skipped suggestion are absent from food_day_totals');
select is(tap.call(:c3, $$ select jsonb_build_object('unit', energy_unit, 'total', total_unrounded, 'n', entry_count)
  from public.food_day_totals where journal_date = '2026-12-21' $$), '{"n": 1, "unit": "kcal", "total": 90}'::jsonb,
  'AC 3 the confirmed suggestion is in the day total as 90 kcal');

-- Owner-only reads (BR-025): the owner reads her rows; a trainer with a grant and another account read nothing.
select is(tap.call(:c3, 'select count(*) from public.food_suggestion_states'), '2', 'the owner reads her two states');
select is(tap.call(:c3, 'select count(*) from public.food_routine_items'), '2', 'the owner reads her two items');
select is(tap.call(:t, 'select count(*) from public.food_suggestion_states'), '0',
  'T-010 BR-025 a trainer with a nutrition grant reads no suggestion state');
select is(tap.call(:t, 'select count(*) from public.food_routine_items'), '0',
  'T-010 BR-025 a trainer with a nutrition grant reads no routine item');
select is(tap.call(:c4, 'select count(*) from public.food_suggestion_states'), '0', 'T-010 another account reads no state');
select is(tap.call(:c4, 'select count(*) from public.food_routine_items where id = ' || quote_literal('e1950000-0000-4000-8000-0000000000a1')),
  '0', 'T-010 another account reads none of the owner''s items');
select is(tap.as_role('authenticated', '7e000000-0000-4000-8000-0000000000c3', $$ insert into public.food_suggestion_states
  (client_id, item_id, suggestion_date, state, created_operation_id) values ('7e000000-0000-4000-8000-0000000000c3',
  'e1950000-0000-4000-8000-0000000000a1', '2026-12-28', 'skipped', gen_random_uuid()) $$)->>'sqlstate', '42501',
  'T-018 a direct insert of a suggestion state is refused');

-- T-199: each table has an index led by the owning client column.
select is_empty($$
  select t.rel from unnest(array['food_routine_items', 'food_suggestion_states']) t(rel)
  where not exists (select 1 from pg_index i join pg_class c on c.oid = i.indrelid
                    join pg_attribute a on a.attrelid = c.oid and a.attnum = i.indkey[0]
                    where c.relnamespace = 'public'::regnamespace and c.relname = t.rel and a.attname = 'client_id') $$,
  'T-199 both routine tables have an index led by client_id');

select * from finish();
rollback;
