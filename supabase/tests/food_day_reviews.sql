-- Day review (Task 232; F-039 day review; ADR-037; C-FO-66 food_set_day_reviewed, C-FO-67 food_get_day_review),
-- migrations 20261231092800 and 20261231095800 (the fingerprint of the live entries). Synthetic accounts only: c3 shares nutrition with trainer T, c2 does not, c4 does and then
-- revokes. The fixture gives each client two entries (revision 1) on 2026-12-08.
begin;
\ir _helpers.psql
\ir _coaching_fixture.psql
select plan(38);

select tap.new_account_without_consent('7e000000-0000-4000-8000-0000000000d1', 'review-noconsent@example.test');
\set nc '''7e000000-0000-4000-8000-0000000000d1'''
\set d '''2026-12-08'''

create function tap.mark(p_sub uuid, p_op uuid, p_date text default '2026-12-08') returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.food_set_day_reviewed(%L::uuid, %L::date)', p_op, p_date));
$$;
create function tap.review(p_sub uuid, p_client uuid) returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.food_get_day_review(%L::uuid, %L::date)', p_client, '2026-12-08'));
$$;
create function tap.marked(p_sub uuid, p_client uuid) returns boolean language sql as $$
  select jsonb_typeof(tap.review(p_sub, p_client) -> 'value') = 'object';
$$;
create function tap.entry(p_kcal text default '60') returns jsonb language sql as $$
  select jsonb_build_object('route', 'manual', 'foodName', 'Iaurt', 'labelEnergyValue', p_kcal, 'energyUnit', 'kcal',
    'basis', 'per_100_g', 'portionQuantity', '100', 'journalDate', '2026-12-08', 'entryZone', 'Europe/Bucharest');
$$;
create function tap.eid(p_client uuid, p_route text) returns uuid language sql as $$
  select id from public.food_entries where client_id = p_client and route = p_route and journal_date = '2026-12-08'
    and deleted_at is null order by revision desc, recorded_at limit 1;
$$;

-- Authorization first.
select is(tap.as_role('anon', null, 'select public.food_set_day_reviewed(gen_random_uuid(), ''2026-12-08'')')->>'sqlstate',
  '42501', 'T-020 anon cannot mark');
select is(tap.as_role('anon', null, 'select public.food_get_day_review(gen_random_uuid(), ''2026-12-08'')')->>'sqlstate',
  '42501', 'T-020 anon cannot read the mark');
select is(tap.as_role('anon', null, 'select count(*) from public.food_day_reviews')->>'sqlstate', '42501',
  'T-020 anon reads no row');
select is(tap.mark(null, gen_random_uuid()) #>> '{error,kind}', 'unauthenticated', 'a mark needs an actor');
select is(tap.mark(:nc, gen_random_uuid()) #>> '{error,kind}', 'consent_required', 'the consent gate refuses');
select is(tap.mark(:c3, gen_random_uuid(), null) #>> '{error,field}', 'journalDate', 'a missing date is invalid');
select is(tap.review(:c3, null) #>> '{error,field}', 'clientId', 'a missing client is invalid');

create temp table m1 as select tap.mark(:c3, '7e232000-0000-4000-8000-000000000001') r;
select is((select r #>> '{ok}' from m1), 'true', 'the client marks her day');
select is((select fingerprint from public.food_day_reviews where client_id = :c3),
  (select encode(sha256(convert_to(string_agg(id || ':' || revision, ',' order by id), 'UTF8')), 'hex')
     from public.food_entries where client_id = :c3 and journal_date = :d and deleted_at is null),
  'ADR-037 the stored fingerprint covers id:revision of the live entries, ordered by id');
select ok(tap.marked(:c3, :c3), 'the mark counts while the day is unchanged');
select is(tap.mark(:c3, '7e232000-0000-4000-8000-000000000001'), (select r from m1),
  'the same operation id answers the first result');

-- Trainer reads.
select ok(tap.marked(:t, :c3), 'T-010 the trainer with the nutrition grant reads it');
select is(tap.mark(:c2, gen_random_uuid()) #>> '{ok}', 'true', 'precondition: c2 marks her day');
select is(tap.review(:t, :c2) -> 'value', 'null'::jsonb, 'T-013 without the grant the trainer gets null');
select is(tap.review(:t2, :c3) -> 'value', 'null'::jsonb, 'an unconnected trainer gets null');
select is(tap.review(:c4, :c3) -> 'value', 'null'::jsonb, 'another client gets null');
select is(tap.call(:t, 'select count(*) from public.food_day_reviews'), '1', 'the trainer''s select sees only c3''s row');
select is(tap.mark(:c4, gen_random_uuid()) #>> '{ok}', 'true', 'precondition: c4 marks her day');
select ok(tap.marked(:t, :c4), 'the trainer reads c4 while shared');
select is(tap.call(:c4, format('select public.consent_change_grant(gen_random_uuid(), %L::uuid, ''nutrition'',
  ''not_shared'', 1)', :r4)) #>> '{ok}', 'true', 'precondition: c4 revokes nutrition');
select is(tap.review(:t, :c4) -> 'value', 'null'::jsonb, 'after revocation the trainer gets null');

-- The trainer cannot write (BR-046).
select is((select count(*) from unnest(array[
    'insert into public.food_day_reviews default values',
    'update public.food_day_reviews set revision_seen = 0', 'delete from public.food_day_reviews']) q
  where tap.as_role('authenticated', :t, q)->>'sqlstate' = '42501'), 3::bigint, 'T-018 the trainer has no table write');
select is(tap.mark(:t, gen_random_uuid()) #>> '{value,clientId}', '7e000000-0000-4000-8000-0000000000a1',
  'the command marks only the caller''s own day, never a client''s');

-- Lapse on add, delete and edit; marking again works.
select is(tap.call(:c3, format('select public.food_save_entry(gen_random_uuid(), %L::jsonb)', tap.entry()))
  #>> '{ok}', 'true', 'precondition: an entry is added');
select ok(not tap.marked(:c3, :c3), 'an add lapses the mark');
select tap.mark(:c3, gen_random_uuid());
select ok(tap.marked(:t, :c3), 're-marking works');
select tap.call(:c3, format('select public.food_set_entry_deleted(gen_random_uuid(), %L::uuid, 1, true)',
  tap.eid(:c3, 'manual')));
select ok(not tap.marked(:c3, :c3), 'a delete lapses the mark');
select tap.mark(:c3, gen_random_uuid());
select tap.call(:c3, format('select public.food_revise_entry(gen_random_uuid(), %L::uuid, 1, %L::jsonb)',
  tap.eid(:c3, 'manual'), tap.entry('70')));
select ok(not tap.marked(:c3, :c3), 'an edit lapses the mark');

-- The vectors the earlier number (maximum revision plus count) missed: an edit with a delete, and an energy-only replace.
select tap.mark(:c3, gen_random_uuid());
select is(tap.call(:c3, format('select public.food_revise_entry(gen_random_uuid(), %L::uuid, 2, %L::jsonb)',
  tap.eid(:c3, 'manual'), tap.entry('80'))) #>> '{ok}', 'true', 'precondition: the highest-revision entry is edited');
select is(tap.call(:c3, format('select public.food_set_entry_deleted(gen_random_uuid(), %L::uuid, 1, true)',
  tap.eid(:c3, 'energy_only'))) #>> '{ok}', 'true', 'precondition: the other entry is deleted');
select ok(not tap.marked(:c3, :c3), 'an edit together with a delete lapses the mark');

select ok(tap.marked(:c2, :c2), 'precondition: the mark of c2 counts');
select is(tap.call(:c2, format('select public.food_replace_energy_only(gen_random_uuid(), %L::uuid, 1, %L::jsonb)',
  tap.eid(:c2, 'energy_only'), tap.entry())) #>> '{ok}', 'true', 'precondition: the energy-only entry is replaced');
select ok(not tap.marked(:c2, :c2), 'replacing a revision-1 energy-only entry lapses the mark');

-- A day with no entries can be marked; a mark stored before the fingerprint has lapsed until the day is marked again.
select is(tap.mark(:c2, gen_random_uuid(), '2026-12-20') #>> '{ok}', 'true', 'a day with no entries is marked');
select is(tap.call(:c2, format('select public.food_get_day_review(%L::uuid, ''2026-12-20'')', :c2))
  #>> '{value,journalDate}', '2026-12-20', 'and its mark counts');
update public.food_day_reviews set fingerprint = null, revision_seen = 3 where client_id = :c2 and journal_date = :d;
select ok(not tap.marked(:c2, :c2), 'a mark without a fingerprint has lapsed');
select tap.mark(:c2, gen_random_uuid());
select ok(tap.marked(:c2, :c2), 'marking the day again works');

select * from finish();
rollback;
