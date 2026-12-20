-- Demo seed for the /user and /trainer preview routes (Task: demo routes). LOCAL STACK ONLY: this file is not a
-- migration (QG-10) and is never applied to a hosted database; `pnpm demo:seed` pipes it into the local database
-- container. Synthetic accounts and data only (FX-01): two fake users, one athlete and one trainer, joined by an
-- accepted connection that shares both categories, so the trainer reads the athlete's journal only through the grant
-- (F-003, ADR-009). Idempotent: it removes the two accounts (cascading to all their rows) and writes them again, with
-- dates relative to today so the journal always looks current. The demo password below is public and fake; the
-- /user and /trainer routes sign in with it through the dev server (scripts/demo/session-plugin.ts), never the client.

\set athlete '''d3000000-0000-4000-8000-000000000001'''
\set trainer '''d3000000-0000-4000-8000-000000000002'''

begin;

-- Strength sessions first, as private.delete_account does: strength_sets -> strength_exercises has no cascade, so one
-- cascade from auth.users would fail on a second run (20261217000500_privacy_retention.sql).
delete from public.strength_sessions where client_id in (:athlete, :trainer);
delete from auth.users where id in (:athlete, :trainer);

-- Accounts. GoTrue signs a user in with a password only when the auth row has an email identity, a confirmed email and
-- empty-string (not null) token columns.
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change, email_change_token_current,
  reauthentication_token, phone_change, phone_change_token)
select '00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email,
       extensions.crypt('reps-demo-only', extensions.gen_salt('bf')), now(),
       '{"provider":"email","providers":["email"]}', '{}', now(), now(),
       '', '', '', '', '', '', '', ''
from (values (:athlete::uuid, 'atlet@demo.reps.test'), (:trainer::uuid, 'antrenor@demo.reps.test')) u(id, email);

insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), u.id, u.id::text, 'email',
       jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true), now(), now(), now()
from auth.users u where u.id in (:athlete, :trainer);

-- The sign-up trigger created both profiles; give them names and the current health consent (D-494), so the journal
-- opens without the consent step.
update public.identity_profiles set display_name = 'Andrei (demo)' where id = :athlete;
update public.identity_profiles set display_name = 'Maria (demo)' where id = :trainer;
insert into public.identity_health_consents (account_id, text_version, created_operation_id)
select a, private.health_consent_version(), gen_random_uuid() from unnest(array[:athlete::uuid, :trainer::uuid]) a;

-- Connection: an accepted invitation from the trainer, the relationship, and both categories shared (version 1).
insert into public.consent_invitations (id, trainer_id, label, token_hash, code_hash, status, accepted_by, accepted_at)
values ('d3100000-0000-4000-8000-000000000001', :trainer, 'Andrei (demo)',
        extensions.digest('demo-token', 'sha256'), extensions.digest('demo-code', 'sha256'), 'accepted', :athlete, now());
insert into public.consent_relationships (id, client_id, trainer_id, invitation_id)
values ('d3200000-0000-4000-8000-000000000001', :athlete, :trainer, 'd3100000-0000-4000-8000-000000000001');
update public.consent_invitations set relationship_id = 'd3200000-0000-4000-8000-000000000001'
 where id = 'd3100000-0000-4000-8000-000000000001';
insert into public.consent_grant_versions (relationship_id, client_id, trainer_id, category, version, state,
  changed_by, operation_id)
select 'd3200000-0000-4000-8000-000000000001', :athlete, :trainer, c, 1, 'shared', :athlete, gen_random_uuid()
from unnest(array['workouts', 'nutrition']) c;

-- Food: the last five days, three entries a day (label values per 100 g, energy = label x portion / 100, exact).
insert into public.food_entries (client_id, route, food_name, label_energy_value, energy_unit, basis, preparation_state,
  portion_quantity, portion_measure, energy_value, protein_per_basis, fat_per_basis, carbohydrate_per_basis,
  journal_date, entry_zone, created_operation_id, recorded_at)
select :athlete, 'manual', f.name, f.kcal, 'kcal', 'per_100_g', 'as_sold', f.grams, 'g', f.kcal * f.grams * 0.01,
       f.protein, f.fat, f.carbs, current_date - d.n, 'Europe/Bucharest', gen_random_uuid(),
       (current_date - d.n)::timestamptz + f.at
from generate_series(0, 4) d(n)
cross join (values
  ('Fulgi de ovăz',   370::numeric,  60::numeric, 13::numeric, 7::numeric,  60::numeric, interval '7 hours'),
  ('Piept de pui',    120::numeric, 180::numeric, 23::numeric, 2::numeric,   0::numeric, interval '13 hours'),
  ('Orez fiert',      130::numeric, 200::numeric,  3::numeric, 0.3::numeric, 28::numeric, interval '13 hours 20 minutes')
) f(name, kcal, grams, protein, fat, carbs, at);
insert into public.food_entries (client_id, route, food_name, label_energy_value, energy_unit, basis,
  whole_portion_confirmed, energy_value, journal_date, entry_zone, created_operation_id, recorded_at)
select :athlete, 'energy_only', 'Gustare', 180, 'kcal', 'whole_portion', true, 180, current_date - d.n,
       'Europe/Bucharest', gen_random_uuid(), (current_date - d.n)::timestamptz + interval '17 hours'
from generate_series(0, 4) d(n);

-- Strength: three exercises and four sessions over the last two weeks, loads rising a little each time.
insert into public.strength_exercises (id, client_id, name, name_key)
values ('d3300000-0000-4000-8000-000000000001', :athlete, 'Genuflexiuni', 'genuflexiuni'),
       ('d3300000-0000-4000-8000-000000000002', :athlete, 'Împins la piept', private.strength_name_key('Împins la piept')),
       ('d3300000-0000-4000-8000-000000000003', :athlete, 'Ramat cu haltera', 'ramat cu haltera');
insert into public.strength_sessions (id, client_id, session_date, entry_zone, source, revision, created_operation_id)
select ('d3400000-0000-4000-8000-00000000000' || s.k)::uuid, :athlete, current_date - s.ago, 'Europe/Bucharest',
       'logged', 1, gen_random_uuid()
from (values (1, 12), (2, 9), (3, 5), (4, 2)) s(k, ago);
insert into public.strength_sets (id, session_id, client_id, exercise_id, position, load_value, load_unit, reps)
select gen_random_uuid(), ('d3400000-0000-4000-8000-00000000000' || s.k)::uuid, :athlete,
       ('d3300000-0000-4000-8000-00000000000' || e.k)::uuid,
       (e.k - 1) * 2 + w.pos, e.base + (s.k - 1) * 2.5, 'kg', 10 - w.pos * 2
from generate_series(1, 4) s(k)
cross join (values (1, 60::numeric), (2, 50::numeric), (3, 40::numeric)) e(k, base)
cross join generate_series(1, 2) w(pos);

commit;
