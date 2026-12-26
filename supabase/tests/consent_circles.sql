-- Circle, member, permission and dependent profile tables (Task 387; Epic 173), migration 20261231103870. Own rows only,
-- no client write, cascades, and the access copy. T-017, T-018, T-020. Synthetic accounts only (FX-01).
begin;
\ir _helpers.psql
select plan(19);

select tap.new_account('e3870000-0000-4000-8000-0000000000a1', 'guardian@example.test');
select tap.new_account('e3870000-0000-4000-8000-0000000000a2', 'member@example.test');
select tap.new_account('e3870000-0000-4000-8000-0000000000a3', 'stranger@example.test');
\set g '''e3870000-0000-4000-8000-0000000000a1'''
\set m '''e3870000-0000-4000-8000-0000000000a2'''
\set s '''e3870000-0000-4000-8000-0000000000a3'''

insert into public.identity_dependent_profiles (id, account_id) values ('e3870000-0000-4000-8000-0000000000d1', :g);
insert into public.consent_circles (id, subject_profile_id)
values ('e3870000-0000-4000-8000-0000000000c1', 'e3870000-0000-4000-8000-0000000000d1');
insert into public.consent_circle_members (circle_id, account_id, role)
select 'e3870000-0000-4000-8000-0000000000c1', a::uuid, r from (values (:g, 'rol-a'), (:m, 'rol-b')) v(a, r);
insert into public.consent_circle_permissions (circle_id, account_id, category)
values ('e3870000-0000-4000-8000-0000000000c1', :m, 'categorie');

create temp table t(name text) on commit drop;
insert into t values ('identity_dependent_profiles'), ('consent_circles'), ('consent_circle_members'),
  ('consent_circle_permissions');
create function tap.seen(p_sub uuid, p_table text) returns text language sql as $$
  select tap.as_role('authenticated', p_sub, format('select to_jsonb(count(*)) from public.%I', p_table)) #>> '{value}' $$;
create function tap.all_seen(p_sub uuid) returns text language sql as $$
  select concat_ws('/', tap.seen(p_sub, 'identity_dependent_profiles'), tap.seen(p_sub, 'consent_circles'),
    tap.seen(p_sub, 'consent_circle_members'), tap.seen(p_sub, 'consent_circle_permissions')) $$;

select is((select count(*) from t where tap.as_role('anon', null, format('select to_jsonb(count(*)) from public.%I', name))
  ->> 'sqlstate' = '42501'), 4::bigint, 'T-020 anon reads none of the four');
select ok((select bool_and(relrowsecurity) from pg_class where relnamespace = 'public'::regnamespace
  and relname in (select name from t)), 'row-level security is on for all four');
select ok(not exists (select 1 from t cross join unnest(array['anon', 'authenticated']) r
    where has_table_privilege(r, 'public.' || t.name, 'INSERT, UPDATE, DELETE, TRUNCATE')), 'no client write grant');
select is(tap.all_seen(:g), '1/1/1/0', 'the guardian reads the dependent, the circle and their own membership only');
select is(tap.all_seen(:m), '0/1/1/1', 'a member reads the circle and their own membership and permission');
select is(tap.all_seen(:s), '0/0/0/0', 'T-018 a stranger reads nothing');
select is(tap.as_role('authenticated', :m, $$ with i as (insert into public.identity_dependent_profiles (account_id)
  values (auth.uid()) returning 1) select to_jsonb(count(*)) from i $$) ->> 'sqlstate', '42501', 'a client insert is refused');
select throws_ok($$ insert into public.consent_circle_members (circle_id, account_id, role)
  values ('e3870000-0000-4000-8000-0000000000c1', 'e3870000-0000-4000-8000-0000000000a3', ' ') $$, '23514', null,
  'a blank role is refused');
select throws_ok($$ insert into public.consent_circle_permissions (circle_id, account_id, category)
  values ('e3870000-0000-4000-8000-0000000000c1', 'e3870000-0000-4000-8000-0000000000a3', 'x') $$, '23503', null,
  'a permission needs a membership');

-- EN-8: the four tables reference identity and each other only.
select is_empty($$ select c.confrelid::regclass::text from pg_constraint c join t on c.conrelid = ('public.' || t.name)::regclass
  where c.contype = 'f' and c.confrelid::regclass::text not in ('identity_profiles', 'identity_dependent_profiles',
    'consent_circles', 'consent_circle_members') $$, 'EN-8 no foreign key leaves identity and consent');

create temp table copy as select private.export_account(:m) as doc;
select is((select jsonb_array_length(doc #> '{value,tables,consent_circle_members}') from copy), 1, 'the copy holds the membership');
select is((select jsonb_array_length(doc #> '{value,tables,consent_circle_permissions}') from copy), 1, 'and the permission');
select is(jsonb_array_length(private.export_account(:g) #> '{value,tables,identity_dependent_profiles}'), 1,
  'the guardian''s copy holds the dependent profile');

delete from public.consent_circle_members where account_id = :m;
select is((select count(*) from public.consent_circle_permissions), 0::bigint, 'a permission leaves with its membership');
delete from public.identity_profiles where id = :g;
select is((select count(*) from public.identity_dependent_profiles), 0::bigint, 'the dependent goes with the guardian');
select is((select count(*) from public.consent_circles), 0::bigint, 'and its circle');
select is((select count(*) from public.consent_circle_members), 0::bigint, 'and the memberships');
select is((select count(*) from public.identity_profiles where id = :m), 1::bigint, 'the other member stays');
select is(tap.all_seen(:m), '0/0/0/0', 'and reads nothing of the removed circle');

select * from finish();
rollback;
