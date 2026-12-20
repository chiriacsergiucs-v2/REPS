-- Multi-day repeat (Task 79; F-014, BR-049, BR-014, D-513): T-313 and T-314 for C-FO-34 food_repeat_entry, migrations
-- 20261220000210 and 20261220000240. Synthetic accounts only (FX-01) and the yogurt vector of FX-03 (60 kcal per 100 g
-- x 150 g = 90 kcal, TV-039). Authorization first: another account's source is not_found with no content, the
-- anonymous role is refused, an account without health consent stores nothing. Then the seven dates, the eight dates
-- (TV-040), the idempotent retry, the operation conflicts, the date list refusals, the energy-only repeat (D-513) and
-- the check `food_entries_copied_from_route`.
begin;
\ir _helpers.psql
select plan(42);

select tap.new_account('c7900000-0000-4000-8000-0000000000a1', 'repeat-owner@example.test');
select tap.new_account('c7900000-0000-4000-8000-0000000000a2', 'repeat-other@example.test');
select tap.new_account_without_consent('c7900000-0000-4000-8000-0000000000a3', 'repeat-noconsent@example.test');
\set c  '''c7900000-0000-4000-8000-0000000000a1'''
\set o  '''c7900000-0000-4000-8000-0000000000a2'''
\set nc '''c7900000-0000-4000-8000-0000000000a3'''

create function tap.save(p_sub uuid, p_op uuid, p_entry jsonb) returns jsonb language sql as $$
  select tap.as_role('authenticated', p_sub, format('select public.food_save_entry(%L::uuid, %L::jsonb)', p_op, p_entry));
$$;
create function tap.set_deleted(p_sub uuid, p_op uuid, p_id uuid, p_base int, p_deleted boolean) returns jsonb
language sql as $$
  select tap.as_role('authenticated', p_sub, format('select public.food_set_entry_deleted(%L::uuid, %L::uuid, %L::int, %L::boolean)',
    p_op, p_id, p_base, p_deleted));
$$;
-- The repeat as the signed-in account; p_dates is an array literal such as '{2026-12-08,2026-12-09}'.
create function tap.rep(p_sub uuid, p_op uuid, p_src uuid, p_dates text) returns jsonb language sql as $$
  select tap.as_role('authenticated', p_sub, format('select public.food_repeat_entry(%L::uuid, %L::uuid, %L::date[])',
    p_op, p_src, p_dates));
$$;
create function tap.label(p_v text, p_basis text, p_p text, p_date text) returns jsonb language sql as $$
  select jsonb_build_object('route', 'manual', 'foodName', 'Iaurt natural', 'labelEnergyValue', p_v,
    'energyUnit', 'kcal', 'basis', p_basis, 'preparationState', 'not_stated', 'portionPreparationState', 'not_stated',
    'portionQuantity', p_p, 'journalDate', p_date, 'entryZone', 'Europe/Bucharest');
$$;
create function tap.energy(p_v text, p_date text) returns jsonb language sql as $$
  select jsonb_build_object('route', 'energy_only', 'foodName', 'Gustare', 'labelEnergyValue', p_v, 'energyUnit', 'kcal',
    'basis', 'whole_portion', 'wholePortionConfirmed', true, 'journalDate', p_date, 'entryZone', 'Europe/Bucharest');
$$;
create function tap.stored(p_client uuid) returns bigint language sql as $$
  select count(*) from public.food_entries where client_id = p_client $$;

-- Sources: a = the 7 Dec yogurt (90 kcal) of the owner, b = a second label entry, e = a 500 kcal energy-only entry,
-- x = an entry of the other account, d = a label entry the owner deletes.
create temp table srcs (k text primary key, id uuid not null);
insert into srcs select 'a', (tap.save(:c, 'c7900000-0000-4000-8000-000000000001',
  tap.label('60', 'per_100_g', '150', '2026-12-07')) #>> '{value,value,id}')::uuid;
insert into srcs select 'b', (tap.save(:c, 'c7900000-0000-4000-8000-000000000002',
  tap.label('64', 'per_100_g', '150', '2026-12-07')) #>> '{value,value,id}')::uuid;
insert into srcs select 'e', (tap.save(:c, 'c7900000-0000-4000-8000-000000000003',
  tap.energy('500', '2026-12-07')) #>> '{value,value,id}')::uuid;
insert into srcs select 'x', (tap.save(:o, 'c7900000-0000-4000-8000-000000000004',
  tap.label('60', 'per_100_g', '150', '2026-12-07')) #>> '{value,value,id}')::uuid;
insert into srcs select 'd', (tap.save(:c, 'c7900000-0000-4000-8000-000000000005',
  tap.label('60', 'per_100_g', '150', '2026-12-07')) #>> '{value,value,id}')::uuid;
select tap.set_deleted(:c, 'c7900000-0000-4000-8000-000000000006', (select id from srcs where k = 'd'), 1, true);
select is((select count(*) from srcs), 5::bigint, 'precondition: the five sources were saved');
select is(tap.stored(:c), 4::bigint, 'precondition: the owner holds four entries before any repeat');

-- Authorization (BR-046, ADR-009).
select is(tap.as_role('anon', null, $$ select public.food_repeat_entry(gen_random_uuid(), gen_random_uuid(),
            array['2026-12-08']::date[]) $$)->>'sqlstate', '42501', 'T-313 an anonymous call of food_repeat_entry is refused');
select is(tap.rep(null, 'c7900000-0000-4000-8000-000000000010', (select id from srcs where k = 'a'), '{2026-12-08}')
          #>> '{value,error,kind}', 'unauthenticated', 'T-313 a repeat without a signed-in actor is refused');
select is(tap.rep(:o, 'c7900000-0000-4000-8000-000000000011', (select id from srcs where k = 'a'), '{2026-12-08}')
          #> '{value,error}', '{"kind": "not_found"}'::jsonb,
  'T-313 BR-046 another account''s source is not_found and the answer carries no content');
select is(tap.stored(:o), 1::bigint, 'T-313 the refused repeat stored nothing for the other account');
select is(tap.stored(:c), 4::bigint, 'T-313 the refused repeat stored nothing for the owner');

-- Consent gate (D-494): an account without a current health consent stores nothing.
insert into public.food_entries (client_id, route, label_energy_value, energy_unit, basis, energy_value, journal_date,
  entry_zone, created_operation_id, whole_portion_confirmed)
values ('c7900000-0000-4000-8000-0000000000a3', 'energy_only', 100, 'kcal', 'whole_portion', 100, '2026-12-07',
  'Europe/Bucharest', gen_random_uuid(), true);
select is(tap.rep(:nc, 'c7900000-0000-4000-8000-000000000012',
            (select id from public.food_entries where client_id = :nc), '{2026-12-08}') #>> '{value,error,kind}',
  'consent_required', 'T-313 without a health consent the repeat answers consent_required');
select is(tap.stored(:nc), 1::bigint, 'T-313 the consent gate stored nothing');

-- T-313 (TV-039, BR-049): seven dates give seven copy rows of 90 kcal.
create temp table r1 as select tap.rep(:c, 'c7900000-0000-4000-8000-000000000020', (select id from srcs where k = 'a'),
  '{2026-12-08,2026-12-09,2026-12-10,2026-12-11,2026-12-12,2026-12-13,2026-12-14}') as v;
select is((select v #>> '{value,ok}' from r1), 'true', 'T-313 TV-039 the repeat to 8..14 Dec succeeds');
select is((select jsonb_array_length(v #> '{value,value,entries}') from r1), 7, 'T-313 TV-039 the answer lists seven entries');
select is((select count(*) from public.food_entries where copied_from = (select id from srcs where k = 'a')
             and route = 'copy' and energy_value = 90 and label_energy_value = 60 and basis = 'per_100_g'
             and portion_quantity = 150), 7::bigint,
  'T-313 TV-039 seven copy rows of the source''s inputs and 90 kcal are stored');
select is((select array_agg(journal_date order by journal_date)::text from public.food_entries
           where copied_from = (select id from srcs where k = 'a')),
  '{2026-12-08,2026-12-09,2026-12-10,2026-12-11,2026-12-12,2026-12-13,2026-12-14}',
  'T-313 TV-039 each copy sits on its own journal date');
select is((select count(*) from r1, jsonb_array_elements(r1.v #> '{value,value,entries}') e
           where e ->> 'copiedFrom' = (select id::text from srcs where k = 'a') and e ->> 'energyValue' = '90'), 7::bigint,
  'T-313 TV-039 every answered entry names the source in copiedFrom and carries 90');
select is((select jsonb_build_object('rev', revision, 'date', journal_date, 'e', energy_value, 'deleted', deleted_at,
             'copied', copied_from, 'route', route) from public.food_entries where id = (select id from srcs where k = 'a')),
  '{"rev": 1, "date": "2026-12-07", "e": 90, "deleted": null, "copied": null, "route": "manual"}'::jsonb,
  'T-313 TV-039 the source is unchanged');
select is((select count(*) from public.measurement_events where event_type = 'food_entry_created'
           and entry_id in (select id from public.food_entries where copied_from = (select id from srcs where k = 'a'))
           and attrs = '{"route": "copy"}'::jsonb), 7::bigint, 'T-313 one food_entry_created event per stored row');
select is(tap.stored(:c), 11::bigint, 'T-313 the owner holds four plus seven entries');

-- BR-019: a retry with the same operation id answers the first result and adds no rows.
select is(tap.rep(:c, 'c7900000-0000-4000-8000-000000000020', (select id from srcs where k = 'a'),
            '{2026-12-14,2026-12-13,2026-12-12,2026-12-11,2026-12-10,2026-12-09,2026-12-08}'), (select v from r1),
  'T-313 a retry with the same id (the dates in another order) answers the first result');
select is(tap.stored(:c), 11::bigint, 'T-313 the retry added no rows');
select is(tap.rep(:c, 'c7900000-0000-4000-8000-000000000020', (select id from srcs where k = 'a'), '{2026-12-08,2026-12-09}')
          #>> '{value,error,kind}', 'operation_conflict', 'T-313 the same id with another date set is operation_conflict');
select is(tap.rep(:c, 'c7900000-0000-4000-8000-000000000020', (select id from srcs where k = 'b'),
            '{2026-12-08,2026-12-09,2026-12-10,2026-12-11,2026-12-12,2026-12-13,2026-12-14}')
          #>> '{value,error,kind}', 'operation_conflict', 'T-313 the same id with another source is operation_conflict');
select is(tap.stored(:c), 11::bigint, 'T-313 the conflicts stored nothing');

-- T-314 (TV-040, BR-049): eight dates are refused as invalid and are never cut to seven.
select is(tap.rep(:c, 'c7900000-0000-4000-8000-000000000030', (select id from srcs where k = 'a'),
            '{2026-12-15,2026-12-16,2026-12-17,2026-12-18,2026-12-19,2026-12-20,2026-12-21,2026-12-22}') #> '{value,error}',
  '{"kind": "invalid", "field": "dates", "code": "too_many", "max": 7}'::jsonb,
  'T-314 TV-040 eight dates answer invalid, field dates, code too_many');
select is(tap.stored(:c), 11::bigint, 'T-314 TV-040 nothing is stored, the list is not cut to seven');
select is((select count(*) from public.food_entries where journal_date >= '2026-12-15' and client_id = :c), 0::bigint,
  'T-314 TV-040 no row exists on any of the eight dates');

-- Date list refusals: a date listed twice, an empty list, a null date.
select is(tap.rep(:c, 'c7900000-0000-4000-8000-000000000031', (select id from srcs where k = 'a'), '{2026-12-15,2026-12-15}')
          #> '{value,error}', '{"kind": "invalid", "field": "dates", "code": "duplicate"}'::jsonb,
  'T-314 duplicate dates are invalid');
select is(tap.rep(:c, 'c7900000-0000-4000-8000-000000000032', (select id from srcs where k = 'a'), '{}')
          #> '{value,error}', '{"kind": "invalid", "field": "dates", "code": "required"}'::jsonb,
  'T-314 an empty date list is invalid');
select is(tap.rep(:c, 'c7900000-0000-4000-8000-000000000033', (select id from srcs where k = 'a'), '{2026-12-15,NULL}')
          #> '{value,error}', '{"kind": "invalid", "field": "dates", "code": "required"}'::jsonb,
  'T-314 a null date in the list is invalid');
select is(tap.rep(:c, null, (select id from srcs where k = 'a'), '{2026-12-15}') #>> '{value,error,field}',
  'operationId', 'T-314 a missing operation id is invalid');
select is(tap.stored(:c), 11::bigint, 'T-314 the date list refusals stored nothing');

-- Source refusals: another account's (above), a deleted source and a missing one are not_found with no content.
select is(tap.rep(:c, 'c7900000-0000-4000-8000-000000000034', (select id from srcs where k = 'd'), '{2026-12-15}')
          #> '{value,error}', '{"kind": "not_found"}'::jsonb, 'T-313 a deleted source is not_found with no content');
select is(tap.rep(:c, 'c7900000-0000-4000-8000-000000000035', (select id from srcs where k = 'x'), '{2026-12-15}')
          #> '{value,error}', '{"kind": "not_found"}'::jsonb, 'T-313 the other account''s entry is not_found for the owner');
select is(tap.rep(:c, 'c7900000-0000-4000-8000-000000000036', 'c7900000-0000-4000-8000-0000000000ff', '{2026-12-15}')
          #> '{value,error}', '{"kind": "not_found"}'::jsonb, 'T-313 a missing source is not_found with no content');
select is(tap.stored(:c), 11::bigint, 'T-313 the source refusals stored nothing');

-- D-513 (migration 20261220000240): an energy-only source is repeated as it is, over three dates.
create temp table r2 as select tap.rep(:c, 'c7900000-0000-4000-8000-000000000040', (select id from srcs where k = 'e'),
  '{2026-12-08,2026-12-09,2026-12-10}') as v;
select is((select v #>> '{value,ok}' from r2), 'true', 'D-513 the energy-only repeat over three dates succeeds');
select is((select count(*) from public.food_entries where copied_from = (select id from srcs where k = 'e')
             and route = 'energy_only' and basis = 'whole_portion' and label_energy_value = 500 and energy_value = 500
             and food_name = 'Gustare' and whole_portion_confirmed and portion_quantity is null), 3::bigint,
  'D-513 three energy_only rows, basis whole_portion, label and stored energy equal to the source''s');
select is((select array_agg(journal_date order by journal_date)::text from public.food_entries
           where copied_from = (select id from srcs where k = 'e')), '{2026-12-08,2026-12-09,2026-12-10}',
  'D-513 each energy-only copy sits on its own journal date');
select is((select count(*) from r2, jsonb_array_elements(r2.v #> '{value,value,entries}') e
           where e ->> 'copiedFrom' = (select id::text from srcs where k = 'e') and e ->> 'route' = 'energy_only'
             and e ->> 'energyValue' = '500'), 3::bigint, 'D-513 the answer names the source in copiedFrom, route energy_only');
select is((select count(*) from public.measurement_events where event_type = 'food_entry_created'
           and entry_id in (select id from public.food_entries where copied_from = (select id from srcs where k = 'e'))
           and attrs = '{"route": "energy_only"}'::jsonb), 3::bigint, 'D-513 one event per energy-only row, route energy_only');
select is((select jsonb_build_object('rev', revision, 'route', route, 'e', energy_value, 'copied', copied_from)
           from public.food_entries where id = (select id from srcs where k = 'e')),
  '{"rev": 1, "route": "energy_only", "e": 500, "copied": null}'::jsonb, 'D-513 the energy-only source is unchanged');

-- D-513: the check food_entries_copied_from_route allows copied_from on copy and energy_only, not on manual.
create function tap.manual_row(p_copied uuid, p_op uuid) returns text language sql as $$
  insert into public.food_entries (client_id, route, label_energy_value, energy_unit, basis, preparation_state,
    portion_quantity, portion_measure, energy_value, journal_date, entry_zone, copied_from, created_operation_id)
  values ('c7900000-0000-4000-8000-0000000000a1', 'manual', 60, 'kcal', 'per_100_g', 'not_stated', 100, 'g', 60,
    '2026-12-07', 'Europe/Bucharest', p_copied, p_op) returning 'inserted' $$;
select lives_ok($$ select tap.manual_row(null, gen_random_uuid()) $$,
  'D-513 control: the same manual row without copied_from is stored');
select throws_ok($$ select tap.manual_row((select id from srcs where k = 'a'), gen_random_uuid()) $$, '23514',
  'new row for relation "food_entries" violates check constraint "food_entries_copied_from_route"',
  'D-513 a manual row with copied_from is refused by food_entries_copied_from_route');

select * from finish();
rollback;
