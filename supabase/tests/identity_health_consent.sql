-- Health consent and the consent gate (WP-065; F-001 Accounts and sign-in; ADR-028, D-487, D-494): T-286..T-290.
-- Synthetic accounts only. Authorization first: an account reads only its own consent rows and writes them only
-- through C-ID-07 and C-ID-08; without a current consent every journal write answers `consent_required` and stores
-- nothing, a delete stays open, and a trainer's goal for a client follows the client's consent.
begin;
\ir _helpers.psql
\ir _coaching_fixture.psql
\ir _journal_fixture.psql
select plan(59);

select tap.new_account_without_consent('f6500000-0000-4000-8000-0000000000a1', 'consent-new@example.test');
select tap.new_account_without_consent('f6500000-0000-4000-8000-0000000000a2', 'consent-other@example.test');
\set n '''f6500000-0000-4000-8000-0000000000a1'''
\set o '''f6500000-0000-4000-8000-0000000000a2'''

create function tap.give(p_sub uuid, p_op uuid, p_version text default 'ro-2026-12-24') returns jsonb language sql as $$
  select tap.as_role('authenticated', p_sub, format('select public.identity_give_health_consent(%L::uuid, %L)',
    p_op, p_version))->'value';
$$;
create function tap.withdraw(p_sub uuid, p_op uuid) returns jsonb language sql as $$
  select tap.as_role('authenticated', p_sub, format('select public.identity_withdraw_health_consent(%L::uuid)', p_op))
    ->'value';
$$;
create function tap.water(p_sub uuid, p_op uuid) returns jsonb language sql as $$
  select tap.as_role('authenticated', p_sub, format('select public.food_save_water(%L::uuid, %L::jsonb)', p_op,
    '{"journalDate":"2026-12-15","amountMl":250,"entryZone":"Europe/Bucharest"}'))->'value';
$$;
create function tap.water_del(p_sub uuid, p_op uuid, p_id uuid, p_base int, p_deleted boolean) returns jsonb
language sql as $$
  select tap.as_role('authenticated', p_sub, format(
    'select public.food_set_water_deleted(%L::uuid, %L::uuid, %L::int, %L::boolean)', p_op, p_id, p_base, p_deleted))
    ->'value';
$$;
create function tap.rows(p_sub uuid, p_sql text) returns text language sql as $$
  select tap.as_role('authenticated', p_sub, p_sql)->>'value';
$$;

-- T-290 (AC-F001-09) authorization first: no direct insert or update by an API role; own rows only.
select is(tap.as_role('authenticated', :n, format($q$ insert into public.identity_health_consents
    (account_id, text_version, created_operation_id) values (%L::uuid, 'ro-2026-12-15', gen_random_uuid()) returning 1 $q$,
    :n))->>'sqlstate', '42501', 'T-290 an account cannot insert a consent row directly');
select is(tap.as_role('anon', null, 'select count(*)::int from public.identity_health_consents')->>'sqlstate', '42501',
  'T-290 anon cannot read consent rows');
select is(tap.as_role('authenticated', :n, $q$ update public.identity_health_consents set withdrawn_at = now()
    returning 1 $q$)->>'sqlstate', '42501', 'T-290 an account cannot change a consent row directly');
select is(tap.as_role('authenticated', :n, $q$ delete from public.identity_health_consents returning 1 $q$)->>'sqlstate',
  '42501', 'T-290 an account cannot delete a consent row directly');

-- T-287 (AC-F001-06): without consent, each kind of journal write answers consent_required and stores nothing.
select is(tap.water(:n, 'f6500000-0000-4000-8000-000000000001')#>> '{error,kind}', 'consent_required',
  'T-287 a water save without consent is refused');
select is(tap.rows(:n, 'select count(*)::int from public.food_water_entries'), '0', 'T-287 no water entry is stored');
select is((select count(*)::int from public.platform_operations
    where operation_id = 'f6500000-0000-4000-8000-000000000001'), 0, 'T-287 no receipt is written for the refusal');
select is(tap.as_role('authenticated', :n, format('select public.food_save_entry(%L::uuid, %L::jsonb)',
    'f6500000-0000-4000-8000-000000000002', '{}'))#>> '{value,error,kind}', 'consent_required',
  'T-287 a food entry save without consent is refused before validation');
select is(tap.as_role('authenticated', :n, format('select public.strength_create_exercise(%L::uuid, %L)',
    'f6500000-0000-4000-8000-000000000003', 'Genuflexiuni'))#>> '{value,error,kind}', 'consent_required',
  'T-287 a strength command without consent is refused');
select is(tap.rows(:n, 'select count(*)::int from public.strength_exercises'), '0', 'T-287 no exercise is stored');
select is(tap.as_role('authenticated', :n, format('select public.transfer_import_batch(%L::uuid, %L::jsonb)',
    'f6500000-0000-4000-8000-000000000004', 'null'))#>> '{value,error,kind}', 'consent_required',
  'T-287 an import without consent is refused');
select is(tap.as_role('authenticated', :n, format('select public.identity_update_display_name(%L::uuid, %L)',
    'f6500000-0000-4000-8000-000000000005', 'Ana'))#>> '{value,ok}', 'true',
  'T-287 a profile command is not gated');

-- T-286 (AC-F001-05): giving consent stores one record with the text version and time; a stale version is refused.
select is(tap.give(:n, 'f6500000-0000-4000-8000-000000000010', 'ro-2026-01-01')#>> '{error,kind}', 'invalid',
  'T-286 a stale text version is refused');
select is(tap.give(:n, 'f6500000-0000-4000-8000-000000000010', 'ro-2026-01-01')#>> '{error,code}', 'stale',
  'T-286 the refusal names the stale text');
select is(tap.give(:n, 'f6500000-0000-4000-8000-000000000013', 'ro-2026-12-15')#>> '{error,code}', 'stale',
  'T-286 the draft text version is stale once the approved text replaced it (D-502)');
select is(tap.give(:n, 'f6500000-0000-4000-8000-000000000011')#>> '{ok}', 'true', 'T-286 consent is given');
select is(tap.give(:n, 'f6500000-0000-4000-8000-000000000011')#>> '{value,textVersion}', 'ro-2026-12-24',
  'T-286 the same operation id answers the same record');
select is(tap.give(:n, 'f6500000-0000-4000-8000-000000000012')#>> '{ok}', 'true',
  'T-286 giving consent again while it is current answers the current record');
select is(tap.rows(:n, $$ select jsonb_build_object('rows', count(*), 'version', min(text_version),
    'timed', bool_and(given_at is not null), 'current', bool_and(withdrawn_at is null))::text
    from public.identity_health_consents $$),
  '{"rows": 1, "timed": true, "current": true, "version": "ro-2026-12-24"}', 'T-286 one current record is stored');
select is(tap.rows(:o, 'select count(*)::int from public.identity_health_consents'), '0',
  'T-290 another account reads none of these rows');

-- T-287: the refused operation id is accepted once after consent (BR-019).
select is(tap.water(:n, 'f6500000-0000-4000-8000-000000000001')#>> '{ok}', 'true',
  'T-287 the refused operation id is accepted after consent');
select is(tap.water(:n, 'f6500000-0000-4000-8000-000000000001')#>> '{ok}', 'true', 'T-287 a repeat replays the answer');
select is(tap.rows(:n, 'select count(*)::int from public.food_water_entries'), '1', 'T-287 one water entry is stored');

-- T-288 (AC-F001-07): after a withdrawal writes are refused, reads stay, a delete stays open, a restore is a write.
select is(tap.withdraw(:n, 'f6500000-0000-4000-8000-000000000020')#>> '{ok}', 'true', 'T-288 consent is withdrawn');
select is(tap.water(:n, 'f6500000-0000-4000-8000-000000000001')#>> '{ok}', 'true',
  'T-288 an operation confirmed before the withdrawal replays its stored answer');
select is(tap.water(:n, 'f6500000-0000-4000-8000-000000000021')#>> '{error,kind}', 'consent_required',
  'T-288 a new write after the withdrawal is refused');
select is(tap.water_del(:n, 'f6500000-0000-4000-8000-000000000022',
    (select id from public.food_water_entries where client_id = :n), 1, true)#>> '{ok}', 'true',
  'T-288 deleting an entry after the withdrawal succeeds');
select is(tap.water_del(:n, 'f6500000-0000-4000-8000-000000000023',
    (select id from public.food_water_entries where client_id = :n), 2, false)#>> '{error,kind}', 'consent_required',
  'T-288 restoring an entry after the withdrawal is refused');
select is(tap.rows(:n, $$ select count(*)::int from public.identity_health_consents where withdrawn_at is not null $$),
  '1', 'T-288 the record keeps its withdrawal time and stays readable to its owner');
select is(tap.withdraw(:n, 'f6500000-0000-4000-8000-000000000024')#>> '{error,kind}', 'not_found',
  'T-288 withdrawing with no current consent answers not_found');

-- T-289 (AC-F001-08): the trainer's goal for C4 (nutrition shared) follows C4's consent.
select tap.withdraw(:c4, 'f6500000-0000-4000-8000-000000000030');
select is(tap.as_role('authenticated', :t, format('select public.food_set_trainer_goal(%L::uuid, %L::uuid, %L::jsonb)',
    'f6500000-0000-4000-8000-000000000031', :c4,
    '{"energy":{"value":"2200","unit":"kcal"},"effectiveFrom":"2026-12-08"}'))#>> '{value,error,kind}',
  'consent_required', 'T-289 a trainer goal for a client without current consent is refused');
select is((select count(*)::int from public.food_goals where client_id = :c4 and set_by = :t), 0,
  'T-289 no trainer goal is stored');
select is((select count(*)::int from public.platform_operations
    where operation_id = 'f6500000-0000-4000-8000-000000000031'), 0, 'T-289 no receipt is written for the refusal');
select is(tap.as_role('authenticated', :t, format('select public.food_set_trainer_goal(%L::uuid, %L::uuid, %L::jsonb)',
    'f6500000-0000-4000-8000-000000000034', :n,
    '{"energy":{"value":"2200","unit":"kcal"},"effectiveFrom":"2026-12-08"}'))#>> '{value,error,kind}',
  'denied', 'T-289 without a grant the answer is denied, whatever the account''s consent (F-003)');
select is(tap.give(:c4, 'f6500000-0000-4000-8000-000000000032')#>> '{ok}', 'true', 'T-289 the client gives consent again');
select is(tap.as_role('authenticated', :t, format('select public.food_set_trainer_goal(%L::uuid, %L::uuid, %L::jsonb)',
    'f6500000-0000-4000-8000-000000000031', :c4,
    '{"energy":{"value":"2200","unit":"kcal"},"effectiveFrom":"2026-12-08"}'))#>> '{value,ok}',
  'true', 'T-289 the refused goal is stored once consent is given again');

-- Task 906 (ADR-044): without a current consent the database gives the account none of its own journal data. `j` has a
-- row in every journal table; `e` has consent and no rows, so its answers are what "nothing" looks like.
select tap.new_account_without_consent('f9060000-0000-4000-8000-0000000000a1', 'reads-gated@example.test');
select tap.new_account('f9060000-0000-4000-8000-0000000000a2', 'reads-empty@example.test');
\set j '''f9060000-0000-4000-8000-0000000000a1'''
\set e '''f9060000-0000-4000-8000-0000000000a2'''
select tap.seed_journal(:j);

-- The own rows an account reads in every journal table and every view over them. The report photo bucket is not here:
-- this stack has no storage schema.
create function tap.visible(p_sub uuid) returns table (rel text, n int) language plpgsql as $$
declare t text;
begin
  for t in
    select x.rel from tap.journal_tables x
    union all
    select c.relname::text from pg_catalog.pg_class c
     where c.relnamespace = 'public'::regnamespace and c.relkind = 'v' and c.relname ~ '^(food|strength|transfer)_'
  loop
    rel := t;
    n := tap.as_role('authenticated', p_sub, format('select count(*)::int from public.%I', t)) ->> 'value';
    return next;
  end loop;
end $$;
-- Every own-data read function, asked about `p_of`'s rows by `p_of`.
create function tap.reads(p_of uuid) returns table (fn text, answer jsonb) language sql as $$
  select q.fn, tap.as_role('authenticated', p_of, 'select to_jsonb(' || q.call || ')')
  from (values
    ('food_daily_series', 'public.food_daily_series(''2026-12-07'', ''2026-12-09'')'),
    ('food_get_client_day', format('public.food_get_client_day(%L, ''2026-12-08'')', p_of)),
    ('food_client_entry_times', format('public.food_client_entry_times(%L, ''2026-12-08'')', p_of)),
    ('food_get_day_review', format('public.food_get_day_review(%L, ''2026-12-08'') #> ''{value,journalDate}''', p_of)),
    ('food_get_goals', 'public.food_get_goals()'),
    ('food_prep_session', format('public.food_prep_session(%L) #> ''{value,recipes}''', tap.jid(p_of, 'plan'))),
    ('food_recent_entries', 'public.food_recent_entries(10) #> ''{value,entries}'''),
    ('food_meal_ideas', 'public.food_meal_ideas(''2026-12-08'', 2000, ''kcal'') #> ''{value,remaining}'''),
    ('food_week_progress', 'public.food_week_progress(''2026-12-07'')'),
    ('food_plan_swap_candidates', format('public.food_plan_swap_candidates(%L, %L)',
      (select plan_id from public.food_meal_plan_items where client_id = p_of),
      (select id from public.food_meal_plan_items where client_id = p_of))),
    ('strength_client_previous_sessions',
      format('public.strength_client_previous_sessions(%L)', tap.jid(p_of, 'session'))),
    ('strength_daily_series', 'public.strength_daily_series(''2026-12-07'', ''2026-12-09'')'),
    ('strength_get_client_session', format('public.strength_get_client_session(%L)', tap.jid(p_of, 'session'))),
    ('strength_get_session', format('public.strength_get_session(%L)', tap.jid(p_of, 'session'))),
    ('strength_get_week_schedule', 'public.strength_get_week_schedule(''2026-12-07'')'),
    ('strength_list_activities', 'public.strength_list_activities(''2026-12-07'', ''2026-12-09'')'),
    ('strength_list_client_sessions/3', format('public.strength_list_client_sessions(%L, null, null)', p_of)),
    ('strength_list_client_sessions/4', format('public.strength_list_client_sessions(%L, null, null, 10)', p_of)),
    ('strength_list_exercise_sessions',
      format('public.strength_list_exercise_sessions(%L, 10)', tap.jid(p_of, 'exercise'))),
    ('strength_list_routines', 'public.strength_list_routines()'),
    ('strength_list_sessions/2', 'public.strength_list_sessions(null::date, null::date)'),
    ('strength_list_sessions/3', 'public.strength_list_sessions(null::date, null::date, 10)'),
    ('strength_previous_set', format('public.strength_previous_set(%L, null)', tap.jid(p_of, 'exercise'))),
    ('strength_previous_sets', format('public.strength_previous_sets(%L, null)', tap.jid(p_of, 'exercise'))),
    ('strength_recent_records', 'public.strength_recent_records(3)'),
    ('strength_resume_set', format('public.strength_resume_set(%L)', tap.jid(p_of, 'exercise'))),
    ('transfer_import_candidates', 'public.transfer_import_candidates(''{jf-fp}'', ''{2026-12-07,2026-12-08}'')'),
    ('transfer_preview_undo', format('public.transfer_preview_undo(array[%L::uuid])', tap.jid(p_of, 'session'))),
    ('transfer_list_activity_source_preferences', 'public.transfer_list_activity_source_preferences()'),
    ('transfer_list_imported_activities', 'public.transfer_list_imported_activities()')) q(fn, call)
$$;
create temp table nothing as select * from tap.reads(:e);
-- The functions whose answer is not the answer for an account with no rows.
create function tap.leaks(p_of uuid) returns text[] language sql as $$
  select coalesce(array_agg(r.fn order by r.fn), '{}') from tap.reads(p_of) r join nothing x using (fn)
   where r.answer is distinct from x.answer;
$$;

select is_empty($$ select p.proname from pg_proc p where p.pronamespace = 'public'::regnamespace and p.provolatile <> 'v'
    and p.proname ~ '^(food|strength|transfer)_' and p.proname not like 'transfer\_export\_%'
    -- public reference data, not the account's own rows
    and p.proname not in ('food_search_library', 'food_search_catalog', 'food_lookup_gtin',
      'strength_search_exercise_catalog', 'strength_get_catalog_exercise', 'food_catalog_extras') and has_function_privilege('authenticated', p.oid, 'execute')
    and not exists (select 1 from nothing x where split_part(x.fn, '/', 1) = p.proname) $$,
  'T-906 every own-data read function is in the list below');
select is_empty(format($q$ select rel from tap.visible(%L) where n <> 0 $q$, :j),
  'T-906 never consented: no table or view returns a row');
select is(tap.leaks(:j), '{}'::text[], 'T-906 never consented: every read function answers as with no rows');

select is(tap.give(:j, gen_random_uuid())#>> '{ok}', 'true', 'T-906 consent is given');
select is_empty(format($q$ select rel from tap.visible(%L) where n = 0 $q$, :j),
  'T-906 with consent every table and view returns rows');
select is((select count(*)::int from nothing) - cardinality(tap.leaks(:j)), 0,
  'T-906 with consent every read function returns the rows');

select is(tap.withdraw(:j, gen_random_uuid())#>> '{ok}', 'true', 'T-906 consent is withdrawn');
select is_empty(format($q$ select rel from tap.visible(%L) where n <> 0 $q$, :j),
  'T-906 withdrawn: no table or view returns a row');
select is(tap.leaks(:j), '{}'::text[], 'T-906 withdrawn: every read function answers as with no rows');

-- A delete stays open (Art. 17), so its stale answer names the revision and not the record.
select is(concat_ws('/', r.kind, r.answer #>> '{error,kind}', r.answer #>> '{error,currentRevision}',
    (r.answer #> '{error}') ? 'current'), r.kind || '/stale_revision/1/f',
  'T-906 withdrawn: a stale ' || r.kind || ' delete does not return the record')
from (select q.kind, tap.call(:j, 'select ' || q.call) as answer from (values
  ('entry', format('public.food_set_entry_deleted(gen_random_uuid(), %L, 9, true)', tap.jid(:j, 'entry'))),
  ('water', format('public.food_set_water_deleted(gen_random_uuid(), %L, 9, true)',
    (select id from public.food_water_entries where client_id = :j))),
  ('session', format('public.strength_set_session_deleted(gen_random_uuid(), %L, 9, true)', tap.jid(:j, 'session'))),
  ('reminder', format('public.strength_set_reminder_deleted(gen_random_uuid(), %L, 9, true)',
    tap.jid(:j, 'exercise'))),
  ('activity', format('public.strength_set_activity_deleted(gen_random_uuid(), %L, 9, true)',
    tap.jid(:j, 'activity'))),
  ('override', 'public.strength_remove_schedule_override(gen_random_uuid(), 9, '
    || '''{"date":"2026-12-08","action":"skip"}'')')) q(kind, call)) r;

-- Its success answer leaves the record out too (migration 20261231095400): the row, its deletion time and its revision.
select is(((r.answer -> 'value') - 'deletedAt')
    || jsonb_build_object('deleted', jsonb_typeof(r.answer #> '{value,deletedAt}') = 'string'), r.want,
  'T-906 withdrawn: a ' || r.kind || ' delete answers the reduced shape')
from (select q.kind, tap.call(:j, 'select ' || q.call) as answer,
    jsonb_build_object(q.key, q.row_id, 'revision', 2, 'deleted', true) as want
  from (values
    ('entry', 'id', tap.jid(:j, 'entry'),
      format('public.food_set_entry_deleted(gen_random_uuid(), %L, 1, true)', tap.jid(:j, 'entry'))),
    ('water', 'id', (select id from public.food_water_entries where client_id = :j),
      format('public.food_set_water_deleted(gen_random_uuid(), %L, 1, true)',
        (select id from public.food_water_entries where client_id = :j))),
    ('session', 'id', tap.jid(:j, 'session'),
      format('public.strength_set_session_deleted(gen_random_uuid(), %L, 1, true)', tap.jid(:j, 'session'))),
    ('reminder', 'exerciseId', tap.jid(:j, 'exercise'),
      format('public.strength_set_reminder_deleted(gen_random_uuid(), %L, 1, true)', tap.jid(:j, 'exercise'))),
    ('activity', 'id', tap.jid(:j, 'activity'),
      format('public.strength_set_activity_deleted(gen_random_uuid(), %L, 1, true)', tap.jid(:j, 'activity')))
  ) q(kind, key, row_id, call)) r;
select tap.give(:j, gen_random_uuid());
select ok(tap.call(:j, format('select public.food_set_entry_deleted(gen_random_uuid(), %L, 2, false)',
    tap.jid(:j, 'entry'))) -> 'value' ? 'energyValue', 'T-906 with consent the answer is the record');

-- Trainer reads and the data exports do not change with the client's withdrawal (C4 gave consent again above).
create function tap.kept() returns jsonb language sql as $$
  select jsonb_build_object(
    'day', tap.food('7e000000-0000-4000-8000-0000000000a1', '7e000000-0000-4000-8000-0000000000c4'),
    'sessions', tap.list('7e000000-0000-4000-8000-0000000000a1', '7e000000-0000-4000-8000-0000000000c4'),
    'session', tap.get('7e000000-0000-4000-8000-0000000000a1', tap.s('c4', 8)),
    'workouts', tap.call('7e000000-0000-4000-8000-0000000000c4', 'select public.transfer_export_workouts()'),
    'food', tap.call('7e000000-0000-4000-8000-0000000000c4',
      'select public.transfer_export_food(''2026-12-07'', ''2026-12-09'') #- ''{value,exportedAt}'''),
    'access', private.export_account('7e000000-0000-4000-8000-0000000000c4') #> '{value,tables,food_entries}');
$$;
create temp table kept as select tap.kept() as doc;
select is((select jsonb_build_array(jsonb_array_length(doc -> 'day'), jsonb_array_length(doc -> 'sessions'),
    jsonb_array_length(doc #> '{session,sets}'), jsonb_array_length(doc #> '{workouts,value,rows}'),
    jsonb_array_length(doc -> 'access')) from kept), '[2, 2, 2, 3, 2]'::jsonb,
  'T-906 before the withdrawal the trainer reads and exports return rows');
select tap.withdraw(:c4, gen_random_uuid());
select is(tap.kept(), (select doc from kept), 'T-906 trainer reads and exports are unchanged by the withdrawal');

select * from finish();
rollback;
