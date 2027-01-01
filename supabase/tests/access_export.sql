-- Full copy for an access request (WP-083; F-001, LEG-11, GDPR Art. 15(3)): T-299, the operator function
-- private.export_account that the staging rehearsal T-190 runs (docs/runbooks/access-request-export.md). It returns
-- every row of one synthetic account and none of another, leaves secret hashes out, changes nothing, and no API role
-- can run it. Synthetic accounts only (FX-01, FX-02, FX-04; D-601).
begin;
\ir _helpers.psql
\ir _coaching_fixture.psql
select plan(19);

create function tap.export(p_account uuid) returns jsonb language sql as $$
  select private.export_account(p_account) $$;
-- The identity columns of an exported row (the columns the export selects on).
create function tap.names(p_row jsonb, p_account uuid) returns boolean language sql immutable as $$
  select p_account::text in (p_row->>'client_id', p_row->>'trainer_id', p_row->>'actor_id', p_row->>'account_id',
    p_row->>'changed_by', p_row->>'set_by', p_row->>'accepted_by', p_row->>'id') $$;

-- A note by T on C2's session, so the copy holds trainer-authored content about C2 (LEG-10).
select tap.publish(:t, '7ede0000-0000-4000-8000-0000000000e1', tap.s('c2', 8), 1, 'Nota pentru C2');
-- T's plans and food templates: one of each for C2, one for C3, one for nobody; the C2 plan has a later version that
-- was not assigned.
insert into public.coaching_plans (id, trainer_id, name)
select ('7eb10000-0000-4000-8000-00000000000' || n)::uuid, :t, 'Plan ' || n from generate_series(1, 3) n;
insert into public.coaching_plan_versions (plan_id, version, trainer_id, content)
select ('7eb10000-0000-4000-8000-00000000000' || v.n)::uuid, v.version, :t, '{}'
from (values (1, 1), (1, 2), (2, 1), (3, 1)) v(n, version);
insert into public.coaching_plan_assignments (plan_id, version, relationship_id, client_id, trainer_id,
  original_due_date, due_date)
values ('7eb10000-0000-4000-8000-000000000001', 1, :r2, :c2, :t, '2026-12-14', '2026-12-14'),
       ('7eb10000-0000-4000-8000-000000000002', 1, :r3, :c3, :t, '2026-12-14', '2026-12-14');
insert into public.food_trainer_templates (id, trainer_id, name, basis, energy_unit, energy_value, created_operation_id)
select ('7ef00000-0000-4000-8000-00000000000' || n)::uuid, :t, 'Model ' || n, 'per_100_g', 'kcal', 100,
       gen_random_uuid() from generate_series(1, 3) n;
insert into public.food_trainer_template_sends (template_id, relationship_id, client_id, trainer_id)
values ('7ef00000-0000-4000-8000-000000000001', :r2, :c2, :t),
       ('7ef00000-0000-4000-8000-000000000002', :r3, :c3, :t);
-- The ids (and version) of one exported table, in order.
create function tap.ids(p_doc jsonb, p_table text) returns text language sql immutable as $$
  select coalesce(string_agg(right(coalesce(r->>'id', r->>'plan_id'), 1) || coalesce('v' || (r->>'version'), ''), ','
    order by coalesce(r->>'id', r->>'plan_id'), r->>'version'), '')
  from jsonb_array_elements(p_doc #> array['value', 'tables', p_table]) r $$;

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
                   where not tap.names(r, '7e000000-0000-4000-8000-0000000000c2')
                     and t.key not in ('coaching_plans', 'coaching_plan_versions', 'food_trainer_templates') $$,
  'T-299 every row of the copy names the account under an identity column');
select ok((select strpos(doc::text, '7e000000-0000-4000-8000-0000000000c3') = 0
              and strpos(doc::text, 'c3-tr@example.test') = 0 from copy),
  'T-299 no row of another client is in the copy');
select ok((select strpos(doc::text, '_hash') = 0 from copy), 'T-299 D-410 no token, code or payload hash leaves');
select is((select jsonb_build_object('receipts', (select count(*) from public.platform_operations),
    'sessions', (select count(*) from public.strength_sessions))), (select to_jsonb(b) from before b),
  'T-299 the export changes nothing');

-- A client's copy holds the trainer's rows their own assignments and sends point at, as row-level security lets them
-- read those rows; the trainer's copy holds all of their own, once.
select is((select jsonb_build_array(tap.ids(doc, 'coaching_plans'), tap.ids(doc, 'coaching_plan_versions'),
    tap.ids(doc, 'food_trainer_templates')) from copy), '["1", "1v1", "1"]'::jsonb,
  'T-299 the copy holds the plan, version and food template given to the account, and no other');
select is(tap.as_role('authenticated', :c2, $$ select jsonb_build_array(
    (select count(*) from public.coaching_plans), (select count(*) from public.coaching_plan_versions),
    (select count(*) from public.food_trainer_templates)) $$) -> 'value', '[1, 1, 1]'::jsonb,
  'T-299 those are the rows the client reads');
select is((select jsonb_build_array(tap.ids(d, 'coaching_plans'), tap.ids(d, 'coaching_plan_versions'),
    tap.ids(d, 'food_trainer_templates')) from tap.export(:t) d), '["1,2,3", "1v1,1v2,2v1,3v1", "1,2,3"]'::jsonb,
  'T-299 the trainer''s copy holds each of their plans, versions and templates once');
select is((select jsonb_build_array(tap.ids(d, 'coaching_plans'), tap.ids(d, 'food_trainer_templates'))
    from tap.export(:c4) d), '["", ""]'::jsonb, 'T-299 a client given nothing gets no trainer row');
update public.identity_health_consents set withdrawn_at = now() where account_id = :c2;
select is((select jsonb_build_array(tap.ids(d, 'coaching_plans'), tap.ids(d, 'food_trainer_templates'))
    from tap.export(:c2) d), '["1", ""]'::jsonb,
  'T-299 without a health consent the client does not read the template, so the copy leaves it out');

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
