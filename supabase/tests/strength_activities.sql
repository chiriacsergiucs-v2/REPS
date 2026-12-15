-- Activity entries (Task 85, was PT-010; PF-034 Exercise, steps and activity logging; ADR-030, ADR-025, ADR-012,
-- D-514, D-494): migrations 20261220000220 and 20261220000241. T-010, T-013, T-017, T-018, T-020, T-023, T-025, T-026,
-- T-187, T-226 for strength_activity_entries and C-ST-30..C-ST-33. Synthetic accounts only (FX-01, FX-04).
-- Authorization first: the owner reads her rows, another account, a trainer with workouts shared and the anonymous role
-- read and write nothing, and every write is a command. Then the typed errors of D-514, idempotent retries, the stale
-- revision, soft delete and Undo, and the delete that stays open after a health-consent withdrawal (D-494).
-- T-023 runs here as a sequential retry: two connections cannot overlap inside one test transaction.
-- Marker assertions are booleans, so no output line carries a marker (FX-07).
begin;
\ir _helpers.psql
\ir _coaching_fixture.psql
select plan(63);

select tap.new_account('a7c00000-0000-4000-8000-0000000000a1', 'activity-owner@example.test');
select tap.new_account('a7c00000-0000-4000-8000-0000000000a2', 'activity-other@example.test');
\set a '''a7c00000-0000-4000-8000-0000000000a1'''
\set b '''a7c00000-0000-4000-8000-0000000000a2'''

create function tap.act_log(p_sub uuid, p_op uuid, p_entry jsonb) returns jsonb language sql as $$
  select tap.as_role('authenticated', p_sub,
    format('select public.strength_log_activity(%L::uuid, %L::jsonb)', p_op, p_entry))->'value';
$$;
create function tap.act_revise(p_sub uuid, p_op uuid, p_id uuid, p_base int, p_entry jsonb) returns jsonb
language sql as $$
  select tap.as_role('authenticated', p_sub,
    format('select public.strength_revise_activity(%L::uuid, %L::uuid, %L::int, %L::jsonb)', p_op, p_id, p_base,
      p_entry))->'value';
$$;
create function tap.act_del(p_sub uuid, p_op uuid, p_id uuid, p_base int, p_deleted boolean) returns jsonb
language sql as $$
  select tap.as_role('authenticated', p_sub,
    format('select public.strength_set_activity_deleted(%L::uuid, %L::uuid, %L::int, %L::boolean)', p_op, p_id,
      p_base, p_deleted))->'value';
$$;
create function tap.act_list(p_sub uuid, p_from date default null, p_to date default null) returns jsonb
language sql as $$
  select tap.as_role('authenticated', p_sub,
    format('select public.strength_list_activities(%L::date, %L::date)', p_from, p_to))->'value';
$$;
-- The id of the entry a log operation created, read from its receipt.
create function tap.act_id(p_op uuid) returns uuid language sql as $$
  select (result#>>'{value,id}')::uuid from public.platform_operations where operation_id = p_op;
$$;
-- An error answer as "kind/field/code".
create function tap.act_err(p_r jsonb) returns text language sql as $$
  select concat_ws('/', p_r#>>'{error,kind}', p_r#>>'{error,field}', p_r#>>'{error,code}');
$$;
create function tap.act_rows(p_client uuid) returns bigint language sql as $$
  select count(*) from public.strength_activity_entries where client_id = p_client;
$$;
create function tap.act_entry(p_kind text, p_dur jsonb default '1800', p_dist jsonb default 'null',
  p_steps jsonb default 'null', p_note jsonb default 'null', p_date text default '2026-12-10') returns jsonb
language sql as $$
  select jsonb_build_object('activityDate', p_date, 'kind', p_kind, 'durationSeconds', p_dur, 'distanceM', p_dist,
    'steps', p_steps, 'note', p_note);
$$;

-- T-018, T-020, T-017: no direct write by a client role, nothing for the anonymous role.
select is(tap.as_role('authenticated', :a, format($q$ insert into public.strength_activity_entries
    (client_id, activity_date, kind, duration_seconds) values (%L, '2026-12-10', 'Alergare', 60) returning 1 $q$, :a))
  ->>'sqlstate', '42501', 'T-018 the owner cannot insert an activity row directly');
select is(tap.as_role('authenticated', :a, $q$ update public.strength_activity_entries set steps = 1 returning 1 $q$)
  ->>'sqlstate', '42501', 'T-018 the owner cannot update an activity row directly');
select is(tap.as_role('authenticated', :a, $q$ delete from public.strength_activity_entries returning 1 $q$)
  ->>'sqlstate', '42501', 'T-018 the owner cannot delete an activity row directly');
select is(tap.as_role('anon', null, 'select count(*)::int from public.strength_activity_entries')->>'sqlstate',
  '42501', 'T-020 the anonymous role cannot read activity rows');
select is(tap.as_role('anon', null, $q$ select public.strength_log_activity(gen_random_uuid(), '{}'::jsonb) $q$)
  ->>'sqlstate', '42501', 'T-020 an anonymous call of strength_log_activity is refused');
select is(tap.as_role('anon', null, 'select public.strength_list_activities(null, null)')->>'sqlstate', '42501',
  'T-020 an anonymous call of strength_list_activities is refused');
select ok((select relrowsecurity from pg_class where oid = 'public.strength_activity_entries'::regclass),
  'T-017 row-level security is enabled on strength_activity_entries');
select ok(not exists (select 1 from unnest(array['anon', 'authenticated']) r
    where has_table_privilege(r, 'public.strength_activity_entries', 'INSERT, UPDATE, DELETE, TRUNCATE')),
  'T-017 client roles hold no write grant on strength_activity_entries');

-- T-226: the private helpers of the activity commands are not executable by API roles.
select ok(not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace,
      unnest(array['anon', 'authenticated']) r
    where n.nspname = 'private' and p.proname like 'strength\_activity\_%'
      and has_function_privilege(r, p.oid, 'execute')),
  'T-226 no private strength_activity function is executable by anon or authenticated');

-- Log (C-ST-30) and the idempotent retry (T-023, T-026).
select is(tap.act_log(:a, 'a7c00000-0000-4000-8000-000000000001',
    tap.act_entry('Alergare', '1800', '"5000.5"', 'null', '"Parc"'))#>>'{ok}', 'true',
  'T-023 the owner logs an activity');
select is(tap.act_log(:a, 'a7c00000-0000-4000-8000-000000000001',
    tap.act_entry('Alergare', '1800', '"5000.5"', 'null', '"Parc"'))#>>'{value,distanceM}', '5000.5',
  'T-023 the distance comes back as the exact decimal string (D-408)');
select is(tap.act_log(:a, 'a7c00000-0000-4000-8000-000000000001',
    tap.act_entry('Alergare', '1800', '"5000.5"', 'null', '"Parc"')),
  (select result from public.platform_operations where operation_id = 'a7c00000-0000-4000-8000-000000000001'),
  'T-023 a retry with the same operation id returns the first result');
select is(tap.act_rows(:a), 1::bigint, 'T-023 the retries store one entry');
select is(tap.act_log(:a, 'a7c00000-0000-4000-8000-000000000001',
    tap.act_entry('Alergare', '2400'))#>>'{error,kind}', 'operation_conflict',
  'T-026 the same operation id with a changed payload is a conflict');
select is(tap.act_rows(:a), 1::bigint, 'T-026 the conflict stores nothing');

-- Typed errors (ADR-012, D-514): refused, never clamped or rounded.
select is(tap.act_err(tap.act_log(:a, gen_random_uuid(), tap.act_entry('   '))), 'invalid/kind/required',
  'T-243 a blank kind answers kind required');
select is(tap.act_err(tap.act_log(:a, gen_random_uuid(), tap.act_entry(repeat('a', 201)))), 'invalid/kind/too_long',
  'D-514 a kind of 201 characters answers kind too_long');
select is(tap.act_err(tap.act_log(:a, gen_random_uuid(), tap.act_entry(repeat('ă', 201)))), 'invalid/kind/too_long',
  'D-514 the kind bound counts characters, not bytes');
select is(tap.act_err(tap.act_log(:a, gen_random_uuid(),
    tap.act_entry('Înot', p_note => to_jsonb(repeat('n', 2001))))), 'invalid/note/too_long',
  'D-514 a note of 2,001 characters answers note too_long');
select is(tap.act_err(tap.act_log(:a, gen_random_uuid(), tap.act_entry('Mers', 'null'))), 'invalid/measures/required',
  'D-514 an entry with no duration, distance or steps answers measures required');
select is(tap.act_err(tap.act_log(:a, gen_random_uuid(), tap.act_entry('Mers', '-1'))),
  'invalid/durationSeconds/negative', 'T-243 a negative duration answers negative');
select is(tap.act_err(tap.act_log(:a, gen_random_uuid(), tap.act_entry('Mers', 'null', '"-1"'))),
  'invalid/distanceM/negative', 'T-243 a negative distance answers negative');
select is(tap.act_err(tap.act_log(:a, gen_random_uuid(), tap.act_entry('Mers', 'null', 'null', '-5'))),
  'invalid/steps/negative', 'T-243 negative steps answer negative');
select is(tap.act_err(tap.act_log(:a, gen_random_uuid(), tap.act_entry('Mers', 'null', 'null', '2.5'))),
  'invalid/steps/invalid', 'T-243 a fraction of a step is refused, never rounded');
select is(tap.act_err(tap.act_log(:a, gen_random_uuid(), tap.act_entry('Mers', '3000000000'))),
  'invalid/durationSeconds/invalid', 'T-243 a duration over the integer range is refused, never clamped');
select is(tap.act_err(tap.act_log(:a, gen_random_uuid(), tap.act_entry('Mers', '"30"'))),
  'invalid/durationSeconds/invalid', 'T-243 a duration sent as text is refused');
select is(tap.act_err(tap.act_log(:a, gen_random_uuid(), tap.act_entry('Mers', 'null', '"1.50"'))),
  'invalid/distanceM/invalid', 'T-243 a non-canonical distance string is refused');
select is(tap.act_err(tap.act_log(:a, gen_random_uuid(), tap.act_entry('Mers', p_date => 'ieri'))),
  'invalid/activityDate/not_a_date', 'T-243 a date that is not a civil date is refused');
select is(tap.act_rows(:a), 1::bigint, 'T-243 refused logs store nothing');
select is(tap.act_log(:a, 'a7c00000-0000-4000-8000-000000000002',
    tap.act_entry(repeat('ă', 200), 'null', 'null', '8000', to_jsonb(repeat('n', 2000)), '2026-12-11'))#>>'{ok}',
  'true', 'D-514 a kind of 200 characters and a note of 2,000 are stored, with steps alone');
select throws_ok($q$ insert into public.strength_activity_entries (client_id, activity_date, kind)
    values ('a7c00000-0000-4000-8000-0000000000a1', '2026-12-10', 'Mers') $q$, '23514', null,
  'D-514 a stored row with no measure breaks a check constraint');
select throws_ok($q$ insert into public.strength_activity_entries (client_id, activity_date, kind, steps)
    values ('a7c00000-0000-4000-8000-0000000000a1', '2026-12-10', 'Mers', -1) $q$, '23514', null,
  'Task 84 AC 4 a stored row with negative steps breaks a check constraint');

-- Reads (C-ST-33): the owner's live rows in a date range, newest first.
select is(jsonb_path_query_array(tap.act_list(:a), '$[*].activityDate'), '["2026-12-11", "2026-12-10"]'::jsonb,
  'Task 84 AC 5 the owner lists both entries, newest first');
select is(jsonb_array_length(tap.act_list(:a, '2026-12-10', '2026-12-10')), 1,
  'Task 84 AC 5 a date window returns only the entries in it');

-- Revise (C-ST-31) and the stale revision (T-025).
\set e1 'tap.act_id(''a7c00000-0000-4000-8000-000000000001'')'
select is(tap.act_revise(:a, 'a7c00000-0000-4000-8000-000000000010', :e1, 1,
    tap.act_entry('Alergare', '2400', '"6000"'))#>>'{value,revision}', '2',
  'T-025 a revise on the current revision is accepted and bumps the revision');
select is(tap.act_revise(:a, 'a7c00000-0000-4000-8000-000000000011', :e1, 1,
    tap.act_entry('Alergare', '1200'))#>>'{error,kind}', 'stale_revision',
  'T-025 a revise on a stale base revision answers stale_revision');
select is(tap.act_revise(:a, 'a7c00000-0000-4000-8000-000000000011', :e1, 1,
    tap.act_entry('Alergare', '1200'))#>>'{error,current,durationSeconds}', '2400',
  'T-025 the stale answer carries the current record and the newer value stays');
select is(tap.act_err(tap.act_revise(:a, gen_random_uuid(), :e1, 2,
    tap.act_entry('Alergare', p_note => to_jsonb(repeat('n', 2001))))), 'invalid/note/too_long',
  'D-514 a revise with a note of 2,001 characters answers note too_long');
select is(tap.act_err(tap.act_revise(:a, gen_random_uuid(), :e1, 2, tap.act_entry('Alergare', 'null'))),
  'invalid/measures/required', 'D-514 a revise that removes every measure answers measures required');
select is(tap.act_err(tap.act_revise(:a, gen_random_uuid(), :e1, 2, tap.act_entry(repeat('a', 201)))),
  'invalid/kind/too_long', 'D-514 a revise with a kind of 201 characters answers kind too_long');
select is((select revision from public.strength_activity_entries where id = :e1), 2,
  'T-025 refused revises leave the entry at revision 2');

-- T-010, T-187, T-013: another account and a trainer with workouts shared read nothing and learn nothing.
select is(tap.act_list(:b), '[]'::jsonb, 'T-010 another account lists no activity');
select is(tap.as_role('authenticated', :b, 'select count(*)::int from public.strength_activity_entries')->'value',
  '0'::jsonb, 'T-010 another account reads no activity row');
select is(tap.act_log(:c2, 'a7c00000-0000-4000-8000-000000000020',
    tap.act_entry(tap.marker(1), '600', p_note => to_jsonb(tap.marker(2))))#>>'{ok}', 'true',
  'T-010 a client with workouts shared logs an activity');
select is(tap.as_role('authenticated', :t, 'select count(*)::int from public.strength_activity_entries')->'value',
  '0'::jsonb, 'T-010 ADR-030 the trainer with workouts shared reads no activity row (no trainer path)');
select is(tap.act_list(:t), '[]'::jsonb, 'T-010 ADR-030 the trainer''s own list holds none of the client''s entries');
select is(tap.act_revise(:b, gen_random_uuid(), :e1, 2, tap.act_entry('Alergare')),
  tap.act_revise(:b, gen_random_uuid(), gen_random_uuid(), 2, tap.act_entry('Alergare')),
  'T-187 a revise of another account''s entry answers as for an id that does not exist');
select is(tap.act_del(:b, gen_random_uuid(), :e1, 2, true),
  tap.act_del(:b, gen_random_uuid(), gen_random_uuid(), 2, true),
  'T-187 a delete of another account''s entry answers as for an id that does not exist');
select is(tap.act_revise(:b, gen_random_uuid(), :e1, 2, tap.act_entry('Alergare'))#>>'{error,kind}', 'not_found',
  'T-187 the answer is not_found');
select ok(position('RITM-MARKER' in concat(
    tap.act_revise(:t, gen_random_uuid(), tap.act_id('a7c00000-0000-4000-8000-000000000020'), 1,
      tap.act_entry('Alergare'))::text,
    tap.act_del(:t, gen_random_uuid(), tap.act_id('a7c00000-0000-4000-8000-000000000020'), 1, true)::text,
    tap.act_list(:t)::text, tap.act_list(:b)::text)) = 0,
  'T-013 the denied and empty answers carry no journal value of the client');
select is(tap.act_rows(:c2), 1::bigint, 'T-013 the denied writes changed nothing');

-- Soft delete and Undo (C-ST-32).
select is(tap.act_del(:a, 'a7c00000-0000-4000-8000-000000000030', :e1, 2, true)#>>'{value,revision}', '3',
  'Task 84 the owner deletes the entry; the revision is 3');
select is(jsonb_array_length(tap.act_list(:a)), 1, 'Task 84 a deleted entry leaves the list');
select is(tap.act_revise(:a, gen_random_uuid(), :e1, 3, tap.act_entry('Alergare'))#>>'{error,kind}', 'not_found',
  'Task 84 a deleted entry cannot be revised');
select is(tap.act_del(:a, 'a7c00000-0000-4000-8000-000000000030', :e1, 2, true),
  (select result from public.platform_operations where operation_id = 'a7c00000-0000-4000-8000-000000000030'),
  'T-023 a retried delete returns the first result');
select is(tap.act_del(:a, gen_random_uuid(), :e1, 2, false)#>>'{error,kind}', 'stale_revision',
  'T-025 an Undo on a stale base revision answers stale_revision');
select is(tap.act_del(:a, 'a7c00000-0000-4000-8000-000000000031', :e1, 3, false)#>>'{value,revision}', '4',
  'Task 84 Undo restores the entry; the revision is 4');
select is(jsonb_array_length(tap.act_list(:a)), 2, 'Task 84 the restored entry is listed again');

-- D-494: after a health-consent withdrawal writes are refused and a delete stays open.
select is(tap.as_role('authenticated', :a,
    format('select public.identity_withdraw_health_consent(%L::uuid)', gen_random_uuid()))#>>'{value,ok}', 'true',
  'D-494 the owner withdraws her health consent');
select is(tap.act_log(:a, gen_random_uuid(), tap.act_entry('Mers'))#>>'{error,kind}', 'consent_required',
  'D-494 a log after the withdrawal answers consent_required');
select is(tap.act_revise(:a, gen_random_uuid(), :e1, 4, tap.act_entry('Mers'))#>>'{error,kind}', 'consent_required',
  'D-494 a revise after the withdrawal answers consent_required');
select is(tap.act_del(:a, 'a7c00000-0000-4000-8000-000000000040', :e1, 4, true)#>>'{ok}', 'true',
  'D-494 a delete after the withdrawal is accepted (Art. 17)');
select is(tap.act_del(:a, gen_random_uuid(), :e1, 5, false)#>>'{error,kind}', 'consent_required',
  'D-494 an Undo after the withdrawal is a write and answers consent_required');

select * from finish();
rollback;
