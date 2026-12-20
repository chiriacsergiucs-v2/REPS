-- Training schedule (Task 156, PT-217; PF-037; F-108; C-ST-43 strength_save_schedule_day, C-ST-44
-- strength_set_schedule_override, C-ST-45 strength_get_week_schedule), migration 20261231060100. Day type hard, easy and
-- rest pass and any other value is refused by the database; weekday 0 and 8 are typed `invalid`; one operation id stores
-- one row; a stale base revision answers `stale_revision` with the current row and writes nothing; the week read
-- returns the owner's rows only, a trainer with a grant reads and writes nothing (ADR-034, BR-025), anon is refused; a
-- week with no rows answers two empty lists; a non-Monday week start is `invalid`; the owning client column leads each
-- key (T-199). Synthetic accounts only (FX-01, FX-02): c4 shares both categories with trainer T; c2 has no schedule.
begin;
\ir _helpers.psql
\ir _coaching_fixture.psql
select plan(56);

create function tap.save_day(p_sub uuid, p_op uuid, p_base int, p_day jsonb) returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.strength_save_schedule_day(%L::uuid, %L::int, %L::jsonb)', p_op, p_base, p_day));
$$;
create function tap.set_override(p_sub uuid, p_op uuid, p_base int, p_o jsonb) returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.strength_set_schedule_override(%L::uuid, %L::int, %L::jsonb)', p_op, p_base, p_o));
$$;
create function tap.week(p_sub uuid, p_week text) returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.strength_get_week_schedule(%L::date)', p_week));
$$;
create function tap.day_rows(p_client uuid) returns bigint language sql as $$
  select count(*) from public.strength_schedule_days where client_id = p_client $$;
create function tap.override_rows(p_client uuid) returns bigint language sql as $$
  select count(*) from public.strength_schedule_overrides where client_id = p_client $$;

-- Authorization first.
select is(tap.as_role('anon', null, $$ select public.strength_save_schedule_day(gen_random_uuid(), 0,
  '{"weekday":1,"dayType":"hard"}'::jsonb) $$)->>'sqlstate', '42501', 'T-020 an anonymous save of a day is refused');
select is(tap.as_role('anon', null, $$ select public.strength_set_schedule_override(gen_random_uuid(), 0,
  '{"date":"2026-12-09","action":"skip"}'::jsonb) $$)->>'sqlstate', '42501', 'T-020 an anonymous override is refused');
select is(tap.as_role('anon', null, $$ select public.strength_get_week_schedule('2026-12-07') $$)->>'sqlstate', '42501',
  'T-020 an anonymous week read is refused');
select is(tap.as_role('anon', null, 'select count(*) from public.strength_schedule_days')->>'sqlstate', '42501',
  'T-020 anon reads no schedule day');
select is(tap.as_role('anon', null, 'select count(*) from public.strength_schedule_overrides')->>'sqlstate', '42501',
  'T-020 anon reads no override');
select is(tap.save_day(null, '7e156000-0000-4000-8000-000000000001', 0, '{"weekday":1,"dayType":"hard"}') #>> '{error,kind}',
  'unauthenticated', 'C-ST-43 a save without a signed-in actor is refused');
select is(tap.week(null, '2026-12-07') #>> '{error,kind}', 'unauthenticated', 'C-ST-45 a week read without a signed-in actor is refused');

-- Day types: hard, easy and rest pass; revision 1 each.
select is(tap.save_day(:c4, '7e156000-0000-4000-8000-000000000010', 0, '{"weekday":1,"dayType":"hard"}') #> '{value,day}',
  '{"weekday": 1, "dayType": "hard", "revision": 1, "plannedRoutineId": null}'::jsonb, 'C-ST-43 hard is saved at revision 1');
select is(tap.save_day(:c4, '7e156000-0000-4000-8000-000000000011', 0, '{"weekday":2,"dayType":"easy"}') #>> '{value,day,dayType}',
  'easy', 'C-ST-43 easy is saved');
select is(tap.save_day(:c4, '7e156000-0000-4000-8000-000000000012', 0, '{"weekday":3,"dayType":"rest"}') #>> '{value,day,dayType}',
  'rest', 'C-ST-43 rest is saved');
select is(tap.day_rows('7e000000-0000-4000-8000-0000000000c4'), 3::bigint, 'C-ST-43 three rows are stored');

-- Any other day type is refused by the command and by the database.
select is(tap.save_day(:c4, '7e156000-0000-4000-8000-000000000013', 0, '{"weekday":4,"dayType":"sprint"}') #> '{error}',
  '{"kind": "invalid", "field": "dayType", "code": "invalid"}'::jsonb, 'C-ST-43 an unknown day type is invalid');
select is(tap.save_day(:c4, '7e156000-0000-4000-8000-000000000014', 0, '{"weekday":4}') #>> '{error,code}', 'required',
  'C-ST-43 a missing day type is invalid');
select throws_ok($$ insert into public.strength_schedule_days (client_id, weekday, day_type, last_operation_id)
  values ('7e000000-0000-4000-8000-0000000000c4', 4, 'sprint', gen_random_uuid()) $$, '23514',
  'new row for relation "strength_schedule_days" violates check constraint "strength_schedule_days_day_type_check"',
  'C-ST-43 the database refuses a day type other than hard, easy and rest');

-- Weekday bounds.
select is(tap.save_day(:c4, '7e156000-0000-4000-8000-000000000015', 0, '{"weekday":0,"dayType":"hard"}') #> '{error}',
  '{"kind": "invalid", "field": "weekday", "code": "out_of_range", "min": 1, "max": 7}'::jsonb, 'C-ST-43 weekday 0 is invalid');
select is(tap.save_day(:c4, '7e156000-0000-4000-8000-000000000016', 0, '{"weekday":8,"dayType":"hard"}') #>> '{error,code}',
  'out_of_range', 'C-ST-43 weekday 8 is invalid');
select is(tap.save_day(:c4, '7e156000-0000-4000-8000-000000000017', 0, '{"weekday":1.5,"dayType":"hard"}') #>> '{error,code}',
  'out_of_range', 'C-ST-43 a fractional weekday is invalid');
select is(tap.save_day(:c4, '7e156000-0000-4000-8000-000000000018', 0, '{"weekday":"1","dayType":"hard"}') #>> '{error,code}',
  'required', 'C-ST-43 a weekday that is not a number is invalid');
select is(tap.save_day(:c4, '7e156000-0000-4000-8000-000000000019', null, '{"weekday":5,"dayType":"hard"}') #>> '{error,field}',
  'baseRevision', 'C-ST-43 a missing base revision is invalid');
select is(tap.save_day(:c4, '7e156000-0000-4000-8000-00000000001a', 0, '{"weekday":5,"dayType":"hard","plannedRoutineId":"x"}')
  #> '{error}', '{"kind": "invalid", "field": "plannedRoutineId", "code": "invalid"}'::jsonb, 'C-ST-43 a bad routine id is invalid');
select is(tap.day_rows('7e000000-0000-4000-8000-0000000000c4'), 3::bigint, 'C-ST-43 QG-15 the refusals stored nothing');

-- Replay: one operation id stores one row; a changed payload is a conflict.
select is(tap.save_day(:c4, '7e156000-0000-4000-8000-000000000010', 0, '{"weekday":1,"dayType":"hard"}') #>> '{value,day,revision}',
  '1', 'BR-019 a retry with the same operation id answers the first result');
select is(tap.day_rows('7e000000-0000-4000-8000-0000000000c4'), 3::bigint, 'BR-019 the retry stored no extra row');
select is(tap.save_day(:c4, '7e156000-0000-4000-8000-000000000010', 0, '{"weekday":1,"dayType":"easy"}') #>> '{error,kind}',
  'operation_conflict', 'T-026 the same id with another day type is operation_conflict');

-- Stale base: the current row, nothing written; the right base adds a revision and may name a routine.
select is(tap.save_day(:c4, '7e156000-0000-4000-8000-000000000020', 0, '{"weekday":1,"dayType":"rest"}') #> '{error}',
  '{"kind": "stale_revision", "currentRevision": 1, "current": {"weekday": 1, "dayType": "hard", "revision": 1, "plannedRoutineId": null}}'::jsonb,
  'T-025 a base of 0 on an existing row answers stale_revision with the current row');
select is(tap.save_day(:c4, '7e156000-0000-4000-8000-000000000021', 2, '{"weekday":1,"dayType":"rest"}') #>> '{error,currentRevision}',
  '1', 'T-025 a base ahead of the stored revision is stale too');
select is((select day_type from public.strength_schedule_days where client_id = '7e000000-0000-4000-8000-0000000000c4' and weekday = 1),
  'hard', 'T-025 the stale saves wrote nothing');
select is(tap.save_day(:c4, '7e156000-0000-4000-8000-000000000022', 1,
  '{"weekday":1,"dayType":"easy","plannedRoutineId":"7e156000-0000-4000-8000-0000000000aa"}') #> '{value,day}',
  '{"weekday": 1, "dayType": "easy", "revision": 2, "plannedRoutineId": "7e156000-0000-4000-8000-0000000000aa"}'::jsonb,
  'C-ST-43 the right base adds one revision and keeps a routine id');

-- Overrides.
select is(tap.set_override(:c4, '7e156000-0000-4000-8000-000000000030', 0,
  '{"date":"2026-12-09","action":"move","detail":{"to":"2026-12-10"}}') #> '{value,override}',
  '{"date": "2026-12-09", "action": "move", "detail": {"to": "2026-12-10"}, "revision": 1}'::jsonb, 'C-ST-44 a move override is stored');
select is(tap.set_override(:c4, '7e156000-0000-4000-8000-000000000031', 0, '{"date":"2026-12-09","action":"skip"}')
  #>> '{value,override,revision}', '1', 'C-ST-44 another action on the same date is its own row');
select is(tap.set_override(:c4, '7e156000-0000-4000-8000-000000000030', 0,
  '{"date":"2026-12-09","action":"move","detail":{"to":"2026-12-10"}}') #>> '{value,override,revision}', '1',
  'BR-019 a retry of the override answers the first result');
select is(tap.override_rows('7e000000-0000-4000-8000-0000000000c4'), 2::bigint, 'BR-019 the retry stored no extra override');
select is(tap.set_override(:c4, '7e156000-0000-4000-8000-000000000030', 0, '{"date":"2026-12-09","action":"retime"}') #>> '{error,kind}',
  'operation_conflict', 'T-026 the same id with another action is operation_conflict');
select is(tap.set_override(:c4, '7e156000-0000-4000-8000-000000000032', 0,
  '{"date":"2026-12-09","action":"move","detail":{"to":"2026-12-11"}}') #> '{error,currentRevision}', '1',
  'T-025 a stale override base answers the current revision');
select is(tap.set_override(:c4, '7e156000-0000-4000-8000-000000000033', 1,
  '{"date":"2026-12-09","action":"move","detail":null}') #> '{value,override}',
  '{"date": "2026-12-09", "action": "move", "detail": null, "revision": 2}'::jsonb, 'C-ST-44 the right base replaces the detail');
select is(tap.set_override(:c4, '7e156000-0000-4000-8000-000000000034', 0, '{"date":"2026-12-21","action":"intensity","detail":{"level":"low"}}')
  #>> '{value,override,action}', 'intensity', 'C-ST-44 an override in another week is stored');
select is(tap.set_override(:c4, '7e156000-0000-4000-8000-000000000035', 0, '{"date":"2026-12-32","action":"skip"}') #>> '{error,code}',
  'invalid', 'C-ST-44 a date that does not exist is invalid');
select is(tap.set_override(:c4, '7e156000-0000-4000-8000-000000000036', 0, '{"date":"9 Dec","action":"skip"}') #>> '{error,code}',
  'required', 'C-ST-44 a malformed date is invalid');
select is(tap.set_override(:c4, '7e156000-0000-4000-8000-000000000037', 0, '{"date":"2026-12-09","action":"cancel"}') #> '{error}',
  '{"kind": "invalid", "field": "action", "code": "invalid"}'::jsonb, 'C-ST-44 an unknown action is invalid');
select is(tap.set_override(:c4, '7e156000-0000-4000-8000-000000000038', 0, '{"date":"2026-12-09","action":"retime","detail":[1]}')
  #> '{error}', '{"kind": "invalid", "field": "detail", "code": "invalid"}'::jsonb, 'C-ST-44 a detail that is not an object is invalid');
select is(tap.override_rows('7e000000-0000-4000-8000-0000000000c4'), 3::bigint, 'C-ST-44 the refusals stored nothing');

-- The week read: the owner's days and the overrides dated inside the week.
select is(tap.week(:c4, '2026-12-07') #> '{value,days}',
  '[{"weekday": 1, "dayType": "easy", "revision": 2, "plannedRoutineId": "7e156000-0000-4000-8000-0000000000aa"},
    {"weekday": 2, "dayType": "easy", "revision": 1, "plannedRoutineId": null},
    {"weekday": 3, "dayType": "rest", "revision": 1, "plannedRoutineId": null}]'::jsonb,
  'C-ST-45 the week read lists the owner''s days in weekday order');
select is(tap.week(:c4, '2026-12-07') #> '{value,overrides}',
  '[{"date": "2026-12-09", "action": "move", "detail": null, "revision": 2},
    {"date": "2026-12-09", "action": "skip", "detail": null, "revision": 1}]'::jsonb,
  'C-ST-45 only the overrides dated inside the week are listed, by date and action');
select is(tap.week(:c4, '2026-12-14') #> '{value,overrides}', '[]'::jsonb, 'C-ST-45 a week without overrides lists none');
select is(tap.week(:c2, '2026-12-07') #> '{value}', '{"days": [], "overrides": [], "weekStart": "2026-12-07"}'::jsonb,
  'C-ST-45 AC 5 a week with no rows answers two empty lists, no default day type');
select is(tap.week(:c4, '2026-12-08') #> '{error}', '{"kind": "invalid", "field": "weekStart", "code": "not_monday"}'::jsonb,
  'C-ST-45 a week start that is not a Monday is invalid');
select is(tap.week(:c4, null) #>> '{error,code}', 'required', 'C-ST-45 a missing week start is invalid');

-- Owner-only (BR-025): a trainer with a grant and another account read and write nothing of the owner's.
select is(tap.call(:t, 'select count(*) from public.strength_schedule_days'), '0',
  'T-010 BR-025 a trainer with workouts and nutrition grants reads no schedule day');
select is(tap.call(:t, 'select count(*) from public.strength_schedule_overrides'), '0',
  'T-010 BR-025 a trainer with grants reads no override');
select is(tap.week(:t, '2026-12-07') #> '{value,days}', '[]'::jsonb, 'T-010 the trainer''s week read holds nothing of the client''s');
select is(tap.save_day(:t, '7e156000-0000-4000-8000-000000000040', 0, '{"weekday":1,"dayType":"rest"}') #>> '{value,day,revision}', '1',
  'T-014 the trainer''s save lands on the trainer''s own schedule');
select is((select day_type from public.strength_schedule_days where client_id = '7e000000-0000-4000-8000-0000000000c4' and weekday = 1),
  'easy', 'T-014 the client''s day is unchanged by the trainer''s save');
select is(tap.as_role('authenticated', '7e000000-0000-4000-8000-0000000000a1', $$ update public.strength_schedule_days
  set day_type = 'rest' where client_id = '7e000000-0000-4000-8000-0000000000c4' $$)->>'sqlstate', '42501',
  'T-014 a trainer''s direct update of a client''s day is refused');
select is(tap.call(:c3, 'select count(*) from public.strength_schedule_days'), '0', 'T-010 another account reads none of the owner''s rows');
select is(tap.as_role('authenticated', '7e000000-0000-4000-8000-0000000000c4', $$ insert into public.strength_schedule_overrides
  (client_id, override_date, action, last_operation_id) values ('7e000000-0000-4000-8000-0000000000c4', '2026-12-30', 'skip',
  gen_random_uuid()) $$)->>'sqlstate', '42501', 'T-018 a direct insert of an override is refused');

-- T-199: the owning client column leads each key.
select is_empty($$
  select t.rel from unnest(array['strength_schedule_days', 'strength_schedule_overrides']) t(rel)
  where not exists (select 1 from pg_index i join pg_class c on c.oid = i.indrelid
                    join pg_attribute a on a.attrelid = c.oid and a.attnum = i.indkey[0]
                    where c.relnamespace = 'public'::regnamespace and c.relname = t.rel and i.indisprimary
                      and a.attname = 'client_id') $$,
  'T-199 the primary key of both schedule tables leads with client_id');

select * from finish();
rollback;
