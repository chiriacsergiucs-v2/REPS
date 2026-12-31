-- body_measurement_entries and its two commands (Task 355; ADR-059). Acceptance: (1) RLS on and no client write grant,
-- (2) a kind outside the list is a typed error, (3) a repeated operation id returns the first result, (4) another
-- person's rows are denied like not found.
begin;
\ir _helpers.psql
\ir _coaching_fixture.psql
select plan(29);

create function tap.save(p_sub uuid, p_entry text, p_id uuid default null, p_base int default null,
  p_op uuid default gen_random_uuid()) returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.body_save_measurement(%L::uuid, %L::uuid, %L::int, %L::jsonb)',
    p_op, p_id, p_base, p_entry));
$$;
create function tap.set_deleted(p_sub uuid, p_id uuid, p_base int, p_deleted boolean default true) returns jsonb
language sql as $$
  select tap.call(p_sub, format('select public.body_set_measurement_deleted(gen_random_uuid(), %L::uuid, %s, %L)',
    p_id, p_base, p_deleted));
$$;
create function tap.entry(p_kind text, p_value text, p_unit text default 'cm') returns text language sql as $$
  select jsonb_build_object('kind', p_kind, 'value', p_value, 'unit', p_unit, 'journalDate', '2026-12-28',
    'entryZone', 'Europe/Bucharest')::text;
$$;
create function tap.visible(p_sub uuid) returns bigint language sql as $$
  select (tap.as_role('authenticated', p_sub,
    'select to_jsonb(count(*)) from public.body_measurement_entries')->>'value')::bigint;
$$;

-- (1)
select ok((select relrowsecurity from pg_class where oid = 'public.body_measurement_entries'::regclass),
  'row-level security is on');
select is((select count(*) from unnest(array['anon', 'authenticated']) r
  cross join unnest(array['insert', 'update', 'delete', 'truncate']) p
  where has_table_privilege(r, 'public.body_measurement_entries', p)), 0::bigint, 'no client role holds a write grant');
select is(tap.as_role('authenticated', :c3, 'insert into public.body_measurement_entries (client_id, kind, value, unit,'
  ' journal_date, entry_zone, created_operation_id) values (auth.uid(), ''waist'', 80, ''cm'', ''2026-12-28'','
  ' ''Europe/Bucharest'', gen_random_uuid()) returning to_jsonb(1)')->>'sqlstate', '42501', 'a direct insert is refused');
select is(tap.as_role('anon', null, format('select public.body_save_measurement(gen_random_uuid(), null, null, %L)',
  tap.entry('waist', '80')))->>'sqlstate', '42501', 'anon does not call the save');
select is(tap.save(null, tap.entry('waist', '80')) #>> '{error,kind}', 'unauthenticated', 'a save needs an actor');

-- (2)
select is(tap.save(:c3, tap.entry('weight', '80')) #> '{error}',
  tap.save(:c3, tap.entry('wrist', '80')) #> '{error}', 'two unknown kinds are refused alike');
select is(tap.save(:c3, tap.entry('weight', '80')) #>> '{error,kind}', 'invalid', 'an unknown kind is a typed error');
select is(tap.save(:c3, tap.entry('weight', '80')) #>> '{error,field}', 'kind', 'and names the field');
select is(tap.save(:c3, tap.entry('waist', '80', '%')) #>> '{error,field}', 'unit', 'a wrong unit is refused');
select is(tap.save(:c3, tap.entry('waist', '0')) #>> '{error,field}', 'value', 'zero is refused');
select is(tap.save(:c3, tap.entry('body_fat', '100.5', '%')) #>> '{error,code}', 'too_large',
  'body fat above 100 is refused');
select is((select count(*) from public.body_measurement_entries where client_id = :c3), 0::bigint,
  'no refusal wrote a row');

-- (3)
\set op '''7e550000-0000-4000-8000-000000000001'''
create temp table first_save as select tap.save(:c3, tap.entry('waist', '80.5'), null, null, :op) r;
select is((select r #>> '{value,value}' from first_save), '80.5', 'the value is stored unrounded');
select is(tap.save(:c3, tap.entry('waist', '80.5'), null, null, :op), (select r from first_save),
  'a repeated operation id returns the first result');
select is((select count(*) from public.body_measurement_entries where client_id = :c3), 1::bigint,
  'and writes one row');

-- (4)
select (select r #>> '{value,id}' from first_save) as id \gset
select is(tap.visible(:c3), 1::bigint, 'the owner reads the row');
select is(tap.visible(:c4), 0::bigint, 'another client reads none');
select is(tap.visible(:t), 0::bigint, 'a trainer reads none');
select is(tap.save(:c4, tap.entry('waist', '81'), :'id', 1) -> 'error',
  tap.save(:c4, tap.entry('waist', '81'), gen_random_uuid(), 1) -> 'error',
  'another person''s row answers like a missing one');
select is(tap.save(:c4, tap.entry('waist', '81'), :'id', 1) #>> '{error,kind}', 'not_found', 'that is not_found');
select is(tap.set_deleted(:c4, :'id', 1) #>> '{error,kind}', 'not_found', 'another person cannot delete it');
select is((select revision from public.body_measurement_entries where id = :'id'), 1, 'the row is unchanged');

-- The owner's own edit, stale base, delete and undo.
select is(tap.save(:c3, tap.entry('waist', '79'), :'id', 1) #>> '{value,revision}', '2', 'the owner edits it');
select is(tap.save(:c3, tap.entry('waist', '78'), :'id', 1) #>> '{error,kind}', 'stale_revision',
  'a stale base is refused');
select is(tap.set_deleted(:c3, :'id', 2) #>> '{value,revision}', '3', 'the owner deletes it');
select is(tap.set_deleted(:c3, :'id', 3, false) #>> '{value,deletedAt}', null, 'and restores it');

-- Consent withdrawal (ADR-028, ADR-044).
update public.identity_health_consents set withdrawn_at = now() where account_id = :c3::uuid;
select is(tap.save(:c3, tap.entry('waist', '80')) #>> '{error,kind}', 'consent_required',
  'a save needs the health consent');
select is(tap.visible(:c3), 0::bigint, 'and so does a read');
select is(tap.set_deleted(:c3, :'id', 4) #>> '{ok}', 'true', 'a delete stays open without it');

select * from finish();
rollback;
