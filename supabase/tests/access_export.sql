-- Full copy for an access request (WP-083; F-001, LEG-11, GDPR Art. 15(3)): T-299, the operator function
-- private.export_account that the staging rehearsal T-190 runs (docs/runbooks/access-request-export.md). It returns
-- every row of one synthetic account and none of another, leaves secret hashes out, changes nothing, and no API role
-- can run it. Synthetic accounts only (FX-01, FX-02, FX-04; D-601).
begin;
\ir _helpers.psql
\ir _coaching_fixture.psql
select plan(14);

create function tap.export(p_account uuid) returns jsonb language sql as $$
  select private.export_account(p_account) $$;
-- The identity columns of an exported row (the columns the export selects on).
create function tap.names(p_row jsonb, p_account uuid) returns boolean language sql immutable as $$
  select p_account::text in (p_row->>'client_id', p_row->>'trainer_id', p_row->>'actor_id', p_row->>'account_id',
    p_row->>'changed_by', p_row->>'set_by', p_row->>'accepted_by', p_row->>'id') $$;

-- A note by T on C2's session, so the copy holds trainer-authored content about C2 (LEG-10).
select tap.publish(:t, '7ede0000-0000-4000-8000-0000000000e1', tap.s('c2', 8), 1, 'Nota pentru C2');
create temp table before as select (select count(*) from public.platform_operations) as receipts,
  (select count(*) from public.strength_sessions) as sessions;
create temp table copy as select tap.export(:c2) as doc;

select is((select doc->>'ok' from copy), 'true', 'T-299 the export of a synthetic account answers ok');
select is((select doc #>> '{value,accountId}' from copy), '7e000000-0000-4000-8000-0000000000c2',
  'T-299 the copy names the account it was made for');
select is((select jsonb_build_object(
    'profile', jsonb_array_length(doc #> '{value,tables,identity_profiles}'),
    'sessions', jsonb_array_length(doc #> '{value,tables,strength_sessions}'),
    'sets', jsonb_array_length(doc #> '{value,tables,strength_sets}'),
    'exercises', jsonb_array_length(doc #> '{value,tables,strength_exercises}'),
    'food', jsonb_array_length(doc #> '{value,tables,food_entries}'),
    'relationships', jsonb_array_length(doc #> '{value,tables,consent_relationships}'),
    'grants', jsonb_array_length(doc #> '{value,tables,consent_grant_versions}'),
    'notes', jsonb_array_length(doc #> '{value,tables,coaching_session_notes}')) from copy),
  '{"profile":1,"sessions":2,"sets":3,"exercises":1,"food":2,"relationships":1,"grants":2,"notes":1}'::jsonb,
  'T-299 every journal, consent and coaching row of the account is in the copy');
select is((select doc #>> '{value,tables,identity_profiles,0,email}' from copy), 'c2-tr@example.test',
  'T-299 the profile row carries the account''s email');
select ok((select jsonb_array_length(doc #> '{value,tables,measurement_events}') >= 1 from copy),
  'T-299 the pilot events that name the account are in the copy (ids only, BR-044)');
select is_empty($$ select t.key from copy, jsonb_each(doc #> '{value,tables}') t, jsonb_array_elements(t.value) r
                   where not tap.names(r, '7e000000-0000-4000-8000-0000000000c2') $$,
  'T-299 every row of the copy names the account under an identity column');
select ok((select strpos(doc::text, '7e000000-0000-4000-8000-0000000000c3') = 0
              and strpos(doc::text, 'c3-tr@example.test') = 0 from copy),
  'T-299 no row of another client is in the copy');
select ok((select strpos(doc::text, '_hash') = 0 from copy), 'T-299 D-410 no token, code or payload hash leaves');
select is((select jsonb_build_object('receipts', (select count(*) from public.platform_operations),
    'sessions', (select count(*) from public.strength_sessions))), (select to_jsonb(b) from before b),
  'T-299 the export changes nothing');

-- Completeness guard: every public table that references a profile carries one of the identity columns the export
-- reads, so a new table cannot fall out of the copy (or out of T-189's check) unnoticed.
select is_empty($$
  select c.conrelid::regclass::text from pg_constraint c
   where c.contype = 'f' and c.confrelid = 'public.identity_profiles'::regclass
     and c.conrelid::regclass::text not in ('identity_profiles')
     and not exists (select 1 from pg_attribute a where a.attrelid = c.conrelid and a.attnum = any (c.conkey)
                      and a.attname in ('client_id', 'trainer_id', 'actor_id', 'account_id', 'changed_by', 'set_by',
                                        'accepted_by', 'updated_by', 'granted_by')) $$,
  'T-299 every foreign key to identity_profiles uses an identity column the export reads');

select is(tap.export('7e000000-0000-4000-8000-0000000000ff') #>> '{error,kind}', 'not_found',
  'T-299 an unknown account is not_found');
select is(tap.export(null) #>> '{error,kind}', 'not_found', 'T-299 a null account is not_found');
select is(tap.as_role('authenticated', :c2, format('select private.export_account(%L::uuid)', :c2))->>'sqlstate',
  '42501', 'T-299 a signed-in account cannot run export_account, even for itself (operator procedure, D-436)');
select is(tap.as_role('anon', null, format('select private.export_account(%L::uuid)', :c2))->>'sqlstate', '42501',
  'T-299 the anonymous role cannot run export_account');

select * from finish();
rollback;
