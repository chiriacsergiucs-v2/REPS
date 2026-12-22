-- Notification preferences (Task 108, PT-033; identity_get_notification_preferences,
-- identity_save_notification_preference), migration 20261231092000. Owner-only read, no client write grant, idempotent
-- retry, stale revision, typed invalid per field, digest by email only. T-017, T-018, T-020, T-025, T-026, T-187, T-203.
-- Synthetic accounts only (FX-01, FX-04): c4 shares both categories with trainer T.
begin;
\ir _helpers.psql
\ir _coaching_fixture.psql
select plan(41);

create function tap.input(p_extra jsonb default '{}') returns jsonb language sql as $$
  select '{"kind": "meal_reminder", "baseRevision": 0, "localTime": "08:00", "timeZone": "Europe/Bucharest",
    "weekdays": [3, 1], "channel": "in_app", "enabled": true}'::jsonb || p_extra $$;
create function tap.save(p_sub uuid, p_op uuid, p_input jsonb) returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.identity_save_notification_preference(%L::uuid, %L::jsonb)', p_op, p_input)) $$;
create function tap.prefs(p_sub uuid) returns jsonb language sql as $$
  select tap.call(p_sub, 'select public.identity_get_notification_preferences()') $$;
create function tap.stored() returns bigint language sql as $$
  select count(*) from public.identity_notification_preferences $$;
create temp table base as select tap.stored() as n;

select is(tap.as_role('anon', null, $$ select public.identity_save_notification_preference(gen_random_uuid(), '{}') $$) ->> 'sqlstate',
  '42501', 'T-020 an anonymous save is refused');
select is(tap.as_role('anon', null, 'select public.identity_get_notification_preferences()') ->> 'sqlstate', '42501',
  'T-020 an anonymous read is refused');
select is(tap.as_role('anon', null, 'select count(*) from public.identity_notification_preferences') ->> 'sqlstate', '42501',
  'T-013 anon reads no row');
select is(tap.save(null, gen_random_uuid(), tap.input()) #>> '{error,kind}', 'unauthenticated', 'T-020 no actor: unauthenticated');
select is(tap.save(:c4, null, tap.input()) #>> '{error,field}', 'operationId', 'a missing operation id is invalid');
select is(tap.prefs(:c4) -> 'value', '[]'::jsonb, 'nothing saved: an empty list');

select is(tap.save(:c4, '10800000-0000-4000-8000-000000000001', tap.input()) -> 'value',
  '{"kind": "meal_reminder", "localTime": "08:00", "timeZone": "Europe/Bucharest", "weekdays": [1, 3], "channel": "in_app",
    "enabled": true, "revision": 1}'::jsonb, 'the first save creates revision 1 with sorted weekdays');
select is(tap.save(:c4, '10800000-0000-4000-8000-000000000001', tap.input()) #>> '{value,revision}', '1',
  'T-025 a retry answers the first result');
select is(tap.save(:c4, '10800000-0000-4000-8000-000000000001', tap.input('{"enabled": false}')) #>> '{error,kind}',
  'operation_conflict', 'T-026 the same id with another payload is operation_conflict');
select is(tap.stored() - (select n from base), 1::bigint, 'one row stored');

select is(tap.save(:c4, gen_random_uuid(), tap.input('{"enabled": false}')) -> 'error',
  jsonb_build_object('kind', 'stale_revision', 'currentRevision', 1, 'current', tap.prefs(:c4) #> '{value,0}'),
  'T-187 a stale base answers the current row');
select is(tap.prefs(:c4) #>> '{value,0,enabled}', 'true', 'and writes nothing');
select is(tap.save(:c4, gen_random_uuid(), tap.input('{"baseRevision": 1, "enabled": false}')) #>> '{value,revision}', '2',
  'the right base adds a revision');
select is(tap.prefs(:c4) #>> '{value,0,enabled}', 'false', 'disabling keeps the row with enabled false');
select is(tap.save(:c2, gen_random_uuid(), tap.input('{"baseRevision": 3}')) #> '{error}',
  '{"kind": "stale_revision", "currentRevision": 0, "current": null}'::jsonb, 'a base above 0 with no row is stale');

-- Typed invalid per field; nothing repaired.
select is(concat_ws('/', r #>> '{error,field}', r #>> '{error,code}'), want, 'invalid: ' || extra)
from (select extra, want, tap.save(:c2, gen_random_uuid(), tap.input(extra::jsonb)) as r from (values
  ('{"kind": "push"}', 'kind/invalid'), ('{"kind": null}', 'kind/invalid'),
  ('{"baseRevision": -1}', 'baseRevision/required'), ('{"baseRevision": "0"}', 'baseRevision/required'),
  ('{"localTime": "24:00"}', 'localTime/invalid'), ('{"localTime": "8:00"}', 'localTime/invalid'),
  ('{"timeZone": "Mars/Base"}', 'timeZone/invalid'), ('{"timeZone": 2}', 'timeZone/invalid'),
  ('{"weekdays": []}', 'weekdays/invalid'), ('{"weekdays": [0]}', 'weekdays/invalid'), ('{"weekdays": [8]}', 'weekdays/invalid'),
  ('{"weekdays": "1"}', 'weekdays/invalid'), ('{"weekdays": [1, 1]}', 'weekdays/duplicate'),
  ('{"channel": "push"}', 'channel/invalid'), ('{"kind": "coaching_digest"}', 'channel/digest_email_only'),
  ('{"enabled": "yes"}', 'enabled/required')) v(extra, want)) q;
select is(tap.stored() - (select n from base), 1::bigint, 'the refused saves stored nothing');
select is(tap.save(:c4, gen_random_uuid(), tap.input('{"kind": "coaching_digest", "channel": "email"}')) #>> '{value,revision}',
  '1', 'the digest by email is saved');

-- Owner only (T-017, T-018): no trainer path, even with both categories shared.
select is(tap.call(:c4, 'select to_jsonb(count(*)) from public.identity_notification_preferences'), '2'::jsonb, 'the owner reads her rows');
select is(tap.call(:t, 'select to_jsonb(count(*)) from public.identity_notification_preferences'), '0'::jsonb,
  'T-010 the trainer with grants reads no row');
select is(tap.call(:c2, 'select to_jsonb(count(*)) from public.identity_notification_preferences'), '0'::jsonb,
  'T-018 another account reads no row');
select is(tap.prefs(:t) -> 'value', '[]'::jsonb, 'the trainer''s own read holds nothing of the client''s');
select ok(not exists (select 1 from unnest(array['anon', 'authenticated']) r
  where has_table_privilege(r, 'public.identity_notification_preferences', 'INSERT, UPDATE, DELETE, TRUNCATE')),
  'T-017 client roles hold no write grant');
select is(tap.as_role('authenticated', :c4, $$ with u as (update public.identity_notification_preferences set enabled = true returning 1)
  select to_jsonb(count(*)) from u $$) ->> 'sqlstate', '42501', 'T-017 a direct update is refused');
select throws_ok($$ insert into public.identity_notification_preferences (account_id, kind, local_time, time_zone, weekdays,
  channel, enabled, last_operation_id) values ('7e000000-0000-4000-8000-0000000000c2', 'coaching_digest', '08:00', 'UTC', '{1}',
  'in_app', true, gen_random_uuid()) $$, '23514', null, 'the table refuses a digest in-app');
select ok((select bool_and('search_path=""' = any (coalesce(p.proconfig, '{}'))) from pg_proc p where p.oid in
  ('public.identity_get_notification_preferences()'::regprocedure,
   'public.identity_save_notification_preference(uuid,jsonb)'::regprocedure)), 'T-203 both functions fix the search path');

select * from finish();
rollback;
