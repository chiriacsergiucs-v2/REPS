-- Strength settings (WP-046, WP-047, WP-048; F-048, F-051, F-056): T-139, T-152, T-154, T-155 and the server checks of
-- C-ST-15, C-ST-19 and C-ST-21/22 (D-328, D-331, D-335, BR-032..BR-034, TV-031). FX-02: a trainer connected to the
-- client with workouts shared must read no timer, equipment or cue (AC-F048-03, AC-F056-02). Synthetic accounts only.
begin;
\ir _helpers.psql
select plan(27);

select tap.new_account('5d000000-0000-4000-8000-000000000001', 'xc@example.test');
select tap.new_account('5d000000-0000-4000-8000-000000000002', 'xt@example.test');
insert into public.strength_exercises (id, client_id, name, name_key) values
  ('5d0e0000-0000-4000-8000-000000000001', '5d000000-0000-4000-8000-000000000001', 'Împins la piept', 'împins la piept');

-- FX-02: accepted pair with workouts shared, inserted as the consent commands would store it (the invitation row
-- exists only when the invitation package's table is present).
do $$
begin
  if to_regclass('public.consent_invitations') is not null then
    execute $i$ insert into public.consent_invitations (id, trainer_id, label, token_hash, code_hash, status,
        accepted_by, accepted_at)
      values ('5d1a0000-0000-4000-8000-000000000001', '5d000000-0000-4000-8000-000000000002', 'x',
        '\x01', '\x02', 'accepted', '5d000000-0000-4000-8000-000000000001', now()) $i$;
  end if;
end $$;
insert into public.consent_relationships (id, client_id, trainer_id, invitation_id) values
  ('5d2e0000-0000-4000-8000-000000000001', '5d000000-0000-4000-8000-000000000001',
   '5d000000-0000-4000-8000-000000000002', '5d1a0000-0000-4000-8000-000000000001');
insert into public.consent_grant_versions (relationship_id, client_id, trainer_id, category, version, state,
  changed_by, operation_id) values
  ('5d2e0000-0000-4000-8000-000000000001', '5d000000-0000-4000-8000-000000000001',
   '5d000000-0000-4000-8000-000000000002', 'workouts', 1, 'shared', '5d000000-0000-4000-8000-000000000001',
   gen_random_uuid());

create function tap.st(p_sub uuid, p_sql text) returns jsonb language sql as $$
  select tap.as_role('authenticated', p_sub, p_sql)->'value';
$$;

\set c  '''5d000000-0000-4000-8000-000000000001'''
\set t  '''5d000000-0000-4000-8000-000000000002'''
\set ex '''5d0e0000-0000-4000-8000-000000000001'''

select is(tap.st(:t, $q$ select to_jsonb(private.can_read(auth.uid(), '5d000000-0000-4000-8000-000000000001',
                         'workouts', null)) $q$), 'true'::jsonb, 'T-139 FX-02 the trainer holds a shared workouts grant');

-- F-048 rest timer (C-ST-15, D-328): no row means off; enabled needs a positive duration; the base revision is
-- mandatory; owner only.
select is(tap.st(:c, 'select count(*)::int from public.strength_rest_timers'), '0'::jsonb,
  'T-137 D-328 a new account has no timer setting (off, no default duration)');
select is(tap.st(:c, format('select public.strength_set_rest_timer(%L::uuid, %L::uuid, 0, true, 0)',
            '5d0f0000-0000-4000-8000-000000000001', :ex))#>>'{error,field}', 'durationSeconds',
  'T-138 F-048 E1 enabling with 0 s is refused');
select is(tap.st(:c, format('select public.strength_set_rest_timer(%L::uuid, %L::uuid, 0, true, null)',
            '5d0f0000-0000-4000-8000-000000000002', :ex))#>>'{error,field}', 'durationSeconds',
  'T-138 enabling without a duration is refused');
select is(tap.st(:c, format('select public.strength_set_rest_timer(%L::uuid, %L::uuid, 0, true, 90)',
            '5d0f0000-0000-4000-8000-000000000003', :ex))#>>'{value,durationSeconds}', '90',
  'T-138 AC-F048-02 the timer is enabled with 90 s');
select is(tap.st(:c, format('select public.strength_set_rest_timer(%L::uuid, %L::uuid, 0, false, 90)',
            '5d0f0000-0000-4000-8000-000000000004', :ex))#>>'{error,kind}', 'stale_revision',
  'T-138 a second write expecting no row answers stale_revision');
select is(tap.st(:c, format('select public.strength_set_rest_timer(%L::uuid, %L::uuid, null, false, 90)',
            '5d0f0000-0000-4000-8000-000000000005', :ex))#>>'{error,field}', 'baseRevision',
  'T-138 D-431 a missing base revision is invalid');
select is(tap.st(:t, format('select public.strength_set_rest_timer(%L::uuid, %L::uuid, 0, true, 60)',
            '5d0f0000-0000-4000-8000-000000000006', :ex))#>>'{error,kind}', 'not_found',
  'T-139 the trainer cannot write the client''s timer');
select is(tap.st(:t, 'select count(*)::int from public.strength_rest_timers'), '0'::jsonb,
  'T-139 AC-F048-03 with workouts shared the trainer reads no timer duration');

-- F-051 equipment (C-ST-19, D-331, BR-034, TV-031): no default; one unit; owner only.
create temp table eq as select jsonb_build_object('unit', 'kg', 'barMass', '20', 'collarsCounted', true,
  'collarMass', '2.5', 'platePairs', jsonb_build_array(jsonb_build_object('mass', '5', 'pairs', 1))) as e;
select is(tap.st(:c, 'select count(*)::int from public.strength_equipment'), '0'::jsonb,
  'T-148 D-331 a new account has no saved equipment (no default bar mass)');
select is(tap.st(:c, format('select public.strength_save_equipment(%L::uuid, 0, %L::jsonb)',
            '5d0f0000-0000-4000-8000-000000000007', (select e from eq)))#>>'{value,barMass}', '20',
  'T-148 AC-F051-05 the equipment is saved for the next confirmation');
select is(tap.st(:c, 'select plate_pairs from public.strength_equipment'), '[{"mass": "5", "pairs": 1}]'::jsonb,
  'T-148 plate masses are stored as exact decimal strings');
select is(tap.st(:c, format('select public.strength_save_equipment(%L::uuid, 1, %L::jsonb)',
            '5d0f0000-0000-4000-8000-000000000008', (select e || '{"barMass": "0"}' from eq)))#>>'{error,field}',
  'barMass', 'T-148 BR-034 a bar mass of 0 is refused');
select is(tap.st(:c, format('select public.strength_save_equipment(%L::uuid, 1, %L::jsonb)',
            '5d0f0000-0000-4000-8000-000000000009', (select e || '{"unit": "st"}' from eq)))#>>'{error,field}',
  'unit', 'T-146 TV-031 a unit outside kg and lb is refused');
select is(tap.st(:c, format('select public.strength_save_equipment(%L::uuid, 1, %L::jsonb)',
            '5d0f0000-0000-4000-8000-00000000000a', (select e || '{"platePairs": [{"mass": "5", "pairs": 1,
            "unit": "lb"}]}' from eq)))#>>'{error,field}', 'platePairs',
  'T-146 TV-031 a plate pair with its own unit is refused (one unit for every mass)');
select is(tap.st(:c, format('select public.strength_save_equipment(%L::uuid, 1, %L::jsonb)',
            '5d0f0000-0000-4000-8000-00000000000b', (select e || '{"platePairs": []}' from eq)))#>>'{error,field}',
  'platePairs', 'T-148 F-051 E3 no plate pairs is refused');
select is(tap.st(:t, 'select count(*)::int from public.strength_equipment'), '0'::jsonb,
  'T-152 the trainer reads no equipment of the client');
select is(tap.as_role('anon', null, 'select count(*)::int from public.strength_equipment')->>'sqlstate', '42501',
  'T-152 the anonymous role reads no equipment');

-- F-056 reminders (C-ST-21, C-ST-22, D-335, BR-032).
select is(tap.st(:c, format('select public.strength_save_reminder(%L::uuid, %L::uuid, 0, %L)',
            '5d0f0000-0000-4000-8000-00000000000c', :ex, '   '))#>>'{error,field}', 'body',
  'T-153 F-056 E1 an empty cue is refused');
select is(tap.st(:c, format('select public.strength_save_reminder(%L::uuid, %L::uuid, 0, %L)',
            '5d0f0000-0000-4000-8000-00000000000d', :ex, tap.marker(1)))#>>'{value,revision}', '1',
  'T-153 AC-F056-01 a cue is saved for bench press');
select is(tap.st(:t, 'select count(*)::int from public.strength_exercise_reminders'), '0'::jsonb,
  'T-154 AC-F056-02 with workouts shared the trainer reads no cue');
select ok(position(tap.marker(1) in coalesce(tap.as_role('authenticated', :t,
            'select coalesce(jsonb_agg(r), ''[]'') from public.strength_exercise_reminders r')::text, '')) = 0,
  'T-154 no trainer response carries the cue text');

-- T-155 / AC-F056-03: editing the cue leaves past sets unchanged.
select is(tap.st(:c, format('select public.strength_finish_session(%L::uuid, %L::jsonb)',
  '5d0f0000-0000-4000-8000-00000000000e', jsonb_build_object('id', '5d500000-0000-4000-8000-000000000001',
  'sessionDate', '2026-12-07', 'entryZone', 'Europe/Bucharest', 'sets', jsonb_build_array(jsonb_build_object(
  'id', '5d5e0000-0000-4000-8000-000000000001', 'exerciseId', '5d0e0000-0000-4000-8000-000000000001', 'position', 1,
  'loadValue', '40', 'loadUnit', 'kg', 'reps', 6)))))#>>'{ok}', 'true', 'T-155 a bench press session is confirmed');
select is(tap.st(:c, format('select public.strength_save_reminder(%L::uuid, %L::uuid, 1, %L)',
            '5d0f0000-0000-4000-8000-00000000000f', :ex, 'coate aproape'))#>>'{value,body}', 'coate aproape',
  'T-155 the cue is edited');
select is(tap.st(:c, $q$ select public.strength_get_session('5d500000-0000-4000-8000-000000000001') $q$)
            #>>'{sets,0}', '{"id": "5d5e0000-0000-4000-8000-000000000001", "reps": 6, "loadUnit": "kg",
            "position": 1, "loadValue": "40", "exerciseId": "5d0e0000-0000-4000-8000-000000000001",
            "exerciseName": "Împins la piept", "excludedFromComparison": false, "groupId": null,
            "isWarmup": false, "effort": null}'::jsonb::text,
  'T-155 AC-F056-03 the past set is unchanged and carries no cue');
select is(tap.st(:c, format('select public.strength_set_reminder_deleted(%L::uuid, %L::uuid, 2, true)',
            '5d0f0000-0000-4000-8000-000000000010', :ex))#>>'{value,revision}', '3',
  'T-153 D-342 remove is a soft delete');
select is(tap.st(:c, format('select public.strength_set_reminder_deleted(%L::uuid, %L::uuid, 3, false)',
            '5d0f0000-0000-4000-8000-000000000011', :ex))#>>'{value,deletedAt}', null,
  'T-153 D-342 Undo restores the cue');

select * from finish();
rollback;
