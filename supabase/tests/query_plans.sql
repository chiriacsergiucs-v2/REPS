-- Query plans (WP-073; QG-26, D-604, TH-015): T-199. Journal reads filter on the owning client column and the planner
-- uses an index on it, checked on each read's predicate with row-level security applied (the plan an API role gets).
-- Synthetic volume: 60 accounts × 60 days of food entries and sessions (FX-04), analysed inside this transaction, so
-- the statistics and the rows are rolled back with it. Index and report only: no budget (D-604).
begin;
\ir _helpers.psql
select plan(17);

insert into auth.users (id, email, aud, role)
select ('7d000000-0000-4000-8000-' || lpad(g::text, 12, '0'))::uuid, 'qp' || g || '@example.test', 'authenticated',
       'authenticated'
from generate_series(1, 60) g;
create function tap.acct(p_n int) returns uuid language sql immutable as $$
  select ('7d000000-0000-4000-8000-' || lpad(p_n::text, 12, '0'))::uuid $$;
insert into public.food_entries (client_id, route, food_name, label_energy_value, energy_unit, basis,
  whole_portion_confirmed, energy_value, journal_date, entry_zone, created_operation_id)
select tap.acct(g), 'energy_only', 'Gustare', 100, 'kcal', 'whole_portion', true, 100, date '2026-10-01' + d,
       'Europe/Bucharest', gen_random_uuid()
from generate_series(1, 60) g cross join generate_series(0, 59) d;
insert into public.strength_exercises (id, client_id, name, name_key)
select tap.acct(g), tap.acct(g), 'Genuflexiuni', 'genuflexiuni' from generate_series(1, 60) g;
insert into public.strength_sessions (id, client_id, session_date, entry_zone, source, created_operation_id)
select gen_random_uuid(), tap.acct(g), date '2026-10-01' + d, 'Europe/Bucharest', 'logged', gen_random_uuid()
from generate_series(1, 60) g cross join generate_series(0, 59) d;
insert into public.strength_sets (id, session_id, client_id, exercise_id, position, load_value, load_unit, reps)
select gen_random_uuid(), s.id, s.client_id, s.client_id, 1, 60, 'kg', 5 from public.strength_sessions s
where s.client_id in (select tap.acct(g) from generate_series(1, 60) g);
insert into public.strength_activity_entries (client_id, activity_date, kind, steps)
select tap.acct(g), date '2026-10-01' + d, 'Mers', 8000 from generate_series(1, 60) g cross join generate_series(0, 59) d;
analyze public.food_entries;
analyze public.strength_activity_entries;
analyze public.strength_exercises;
analyze public.strength_sessions;
analyze public.strength_sets;

\set me '''7d000000-0000-4000-8000-000000000007'''
\set other '''7d000000-0000-4000-8000-000000000008'''

-- The JSON plan of one statement as the signed-in account (row-level security applies).
create function tap.plan_of(p_sub uuid, p_sql text) returns jsonb language sql as $$
  select tap.as_role('authenticated', p_sub, 'explain (format json) ' || p_sql) -> 'value' $$;
create function tap.uses(p_plan jsonb, p_index text) returns boolean language sql immutable as $$
  select jsonb_path_exists(p_plan, '$.**."Index Name" ? (@ == $i)', jsonb_build_object('i', p_index)) $$;

-- Owner reads (C-FO-06, C-ST-12, C-ST-05, C-ST-01, F-045 calendar).
select ok(tap.uses(tap.plan_of(:me, $$ select * from public.food_day_totals where journal_date = '2026-10-05' $$),
  'food_entries_client_day'), 'T-199 the owner day totals (food_day_totals) use food_entries_client_day');
select ok(tap.uses(tap.plan_of(:me, $$ select * from public.food_week_totals where week_start = '2026-10-05' $$),
  'food_entries_client_day'), 'T-199 the owner weekly totals (food_week_totals) use food_entries_client_day');
-- Task 131 (C-FO-35 food_daily_series): the range read of both views it uses, one account, a date range.
select ok(tap.uses(tap.plan_of(:me, $$ select * from public.food_day_totals
                                       where journal_date between '2026-10-05' and '2026-10-31' $$),
  'food_entries_client_day'), 'T-199 the daily series energy range (food_day_totals) uses food_entries_client_day');
select ok(tap.uses(tap.plan_of(:me, $$ select * from public.food_day_macro_totals
                                       where journal_date between '2026-10-05' and '2026-10-31' $$),
  'food_entries_client_day'), 'T-199 the daily series macro range (food_day_macro_totals) uses food_entries_client_day');
select ok(tap.uses(tap.plan_of(:me, $$ select * from public.strength_week_summary where week_start = '2026-10-05' $$),
  'strength_sessions_client_date'), 'T-199 the owner weekly strength summary (strength_week_summary) uses strength_sessions_client_date');
select ok(tap.uses(tap.plan_of(:me, $$ select id from public.food_entries where client_id = (select auth.uid())
                                       and journal_date = '2026-10-05' and deleted_at is null $$),
  'food_entries_client_day'), 'T-199 the owner day entries use food_entries_client_day');
select ok(tap.uses(tap.plan_of(:me, $$ select s.id from public.strength_sessions s where s.client_id = (select auth.uid())
                                       and s.deleted_at is null and s.session_date >= '2026-11-01' $$),
  'strength_sessions_client_date'), 'T-199 the owner session list (strength_list_sessions) uses strength_sessions_client_date');
select ok(tap.uses(tap.plan_of(:me, $$ select * from public.strength_calendar_days $$), 'strength_sessions_client_date'),
  'T-199 the owner calendar (strength_calendar_days) uses strength_sessions_client_date');
select ok(tap.uses(tap.plan_of(:me, $$ select * from public.strength_my_exercises $$),
  'strength_exercises_client_id_name_key_key'), 'T-199 the owner exercise list (strength_my_exercises) uses its client index');
select ok(tap.uses(tap.plan_of(:me, format($$ select t.id from public.strength_sets t where t.client_id = (select auth.uid())
                                       and t.exercise_id = %L::uuid $$, :me)),
  'strength_sets_client_exercise'), 'T-199 the sets of one exercise use strength_sets_client_exercise');

-- Activity entries (Task 84, C-ST-33 strength_list_activities): the owner's date-range read of live rows.
select ok(tap.uses(tap.plan_of(:me, $$ select a.id from public.strength_activity_entries a
                                       where a.client_id = (select auth.uid()) and a.deleted_at is null
                                       and a.activity_date >= '2026-11-01' and a.activity_date <= '2026-11-30' $$),
  'strength_activity_entries_client_date'),
  'T-199 the owner activity range read (strength_list_activities) uses strength_activity_entries_client_date');

-- Trainer reads (C-ST-12, C-FO-08) filter on the client column passed as a parameter.
select ok(tap.uses(tap.plan_of(:other, format($$ select id from public.food_entries where client_id = %L::uuid
                                       and journal_date = '2026-10-05' and deleted_at is null $$, :me)),
  'food_entries_client_day'), 'T-199 the trainer nutrition day (food_get_client_day) uses food_entries_client_day');
select ok(tap.uses(tap.plan_of(:other, format($$ select s.id from public.strength_sessions s where s.client_id = %L::uuid
                                       and s.deleted_at is null $$, :me)),
  'strength_sessions_client_date'), 'T-199 the trainer session list (strength_list_client_sessions) uses strength_sessions_client_date');

-- The sets of a session are read through the session (C-ST-13).
select ok(tap.uses(tap.plan_of(:me, $$ select t.id from public.strength_sets t
                                       where t.session_id = '7d580000-0000-4000-8000-000000000001' $$),
  'strength_sets_session_id_position_key'), 'T-199 the sets of one session use their session index');

-- Catalog: every journal table has a b-tree index whose first column is the owning client.
select is_empty($$
  select t.rel from unnest(array['food_entries', 'strength_sessions', 'strength_sets', 'strength_exercises',
                                 'transfer_import_rows']) t(rel)
  where not exists (select 1 from pg_index i join pg_class c on c.oid = i.indrelid
                    join pg_attribute a on a.attrelid = c.oid and a.attnum = i.indkey[0]
                    where c.relnamespace = 'public'::regnamespace and c.relname = t.rel and a.attname = 'client_id') $$,
  'T-199 every journal table has an index led by client_id');
-- The self-references of food_entries (migration 20261231095700): each foreign-key check has a partial index.
select is((select count(*)::int from pg_index i join pg_attribute a on a.attrelid = i.indrelid and a.attnum = i.indkey[0]
            where i.indrelid = 'public.food_entries'::regclass and i.indpred is not null
              and a.attname in ('copied_from', 'replaced_by')), 2,
  'T-199 copied_from and replaced_by of food_entries each lead a partial index');
-- The planner's choice needs the account to be a small part of the table: with 60 accounts it sometimes preferred a
-- sequential scan (flaky T-199). More rows for the other accounts make the index path clearly the cheaper one.
insert into public.strength_sessions (id, client_id, session_date, entry_zone, source, created_operation_id)
select gen_random_uuid(), tap.acct(g), date '2026-10-01' - d, 'Europe/Bucharest', 'logged', gen_random_uuid()
from generate_series(1, 60) g cross join generate_series(1, 600) d where g <> 7;
analyze public.strength_sessions;

-- No read path above needs a sequential scan of a journal table for one client. Only the journal table counts: the
-- row-level security subplans read small tables (health consent), where the planner may rightly scan.
select ok(not jsonb_path_exists(tap.plan_of(:me, $$ select s.id from public.strength_sessions s
                                   where s.client_id = (select auth.uid()) and s.deleted_at is null $$),
                                '$.** ? (@."Node Type" == "Seq Scan" && @."Relation Name" == "strength_sessions")'),
  'T-199 the owner session read does not scan the whole table');

select * from finish();
rollback;
