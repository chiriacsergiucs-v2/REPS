-- The access copy lists public.consent_circles for a member and for the subject's guardian, and no other account's
-- circle (migration 20261231152000; LEG-11). The AI guidance and settings rows are listed for their own account only and
-- account deletion removes them (Task 401; T-189, T-190). Synthetic accounts only (FX-01).
begin;
\ir _helpers.psql
select plan(12);

select tap.new_account('e4010000-0000-4000-8000-0000000000a1', 'circle-guardian@example.test');
select tap.new_account('e4010000-0000-4000-8000-0000000000a2', 'circle-member@example.test');
select tap.new_account('e4010000-0000-4000-8000-0000000000a3', 'circle-other@example.test');
\set g '''e4010000-0000-4000-8000-0000000000a1'''
\set m '''e4010000-0000-4000-8000-0000000000a2'''
\set o '''e4010000-0000-4000-8000-0000000000a3'''

-- The first circle: the guardian's dependent, one member who is not the guardian. The second belongs to another account.
insert into public.identity_dependent_profiles (id, account_id)
values ('e4010000-0000-4000-8000-0000000000d1', :g), ('e4010000-0000-4000-8000-0000000000d2', :o);
insert into public.consent_circles (id, subject_profile_id)
values ('e4010000-0000-4000-8000-0000000000c1', 'e4010000-0000-4000-8000-0000000000d1'),
       ('e4010000-0000-4000-8000-0000000000c2', 'e4010000-0000-4000-8000-0000000000d2');
insert into public.consent_circle_members (circle_id, account_id, role)
values ('e4010000-0000-4000-8000-0000000000c1', :m, 'rol-a'), ('e4010000-0000-4000-8000-0000000000c2', :o, 'rol-b');

create function pg_temp.circles(p_account uuid) returns text language sql as $$
  select coalesce(string_agg(x ->> 'id', ',' order by x ->> 'id'), '')
  from jsonb_array_elements(private.export_account(p_account) #> '{value,tables,consent_circles}') x $$;

select is(pg_temp.circles(:m), 'e4010000-0000-4000-8000-0000000000c1', 'the member''s copy lists the circle only');
select is(pg_temp.circles(:g), 'e4010000-0000-4000-8000-0000000000c1', 'and the guardian''s, who is not a member');
select is(pg_temp.circles(:o), 'e4010000-0000-4000-8000-0000000000c2', 'another account gets its own circle only');
delete from public.consent_circle_members where account_id = :m;
select ok(not (private.export_account(:m) #> '{value,tables}' ? 'consent_circles'), 'no key without a circle');

insert into public.coaching_ai_settings (client_id, enabled) values (:m, true), (:o, true);
insert into public.coaching_ai_guidance (client_id, kind, body, model_id)
values (:m, 'weekly_insight', 'Text sintetic A', 'model-sintetic'),
       (:o, 'weekly_insight', 'Text sintetic B', 'model-sintetic');
create temp table copy as select private.export_account(:m) #> '{value,tables}' as t;
select is((select jsonb_array_length(t -> 'coaching_ai_settings') from copy), 1, 'T-190 the copy lists the settings');
select is((select t #>> '{coaching_ai_guidance,0,body}' from copy), 'Text sintetic A', 'T-190 and the guidance');
select is((select jsonb_array_length(t -> 'coaching_ai_guidance') from copy), 1, 'with no row of another account');
select ok((select strpos(t::text, 'e4010000-0000-4000-8000-0000000000a3') = 0 from copy), 'nor its id');

select is(private.delete_account(:m) ->> 'ok', 'true', 'T-189 the account is deleted');
select is((select count(*) from public.coaching_ai_guidance where client_id = :m), 0::bigint, 'with its guidance');
select is((select count(*) from public.coaching_ai_settings where client_id = :m), 0::bigint, 'and its settings');
select is((select count(*) from public.coaching_ai_guidance where client_id = :o)
  + (select count(*) from public.coaching_ai_settings where client_id = :o), 2::bigint, 'another account''s stay');

select * from finish();
rollback;
