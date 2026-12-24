-- food_personal_servings and food_save_serving (Task 193; C-FO-64; F-099), migration 20261231092600. Trainer read
-- through the nutrition grant (ADR-043, migration 20261231096100); writes only through the command. Synthetic accounts only (FX-01, FX-02): c3 shares nutrition with T.
begin;
\ir _helpers.psql
\ir _coaching_fixture.psql
select plan(39);

select tap.new_account_without_consent('7e000000-0000-4000-8000-0000000000d1', 'serving-noconsent@example.test');
\set nc '''7e000000-0000-4000-8000-0000000000d1'''

create function tap.food_of(p_sub uuid, p_op uuid) returns uuid language sql as $$
  select (tap.call(p_sub, format('select public.food_save_personal_food(%L::uuid, %L::jsonb)', p_op,
    jsonb_build_object('name', 'Orez', 'basis', 'per_100_g', 'energyUnit', 'kcal', 'energyValue', '350',
      'entryZone', 'Europe/Bucharest'))) #>> '{value,id}')::uuid;
$$;
create function tap.serve(p_sub uuid, p_op uuid, p_in jsonb) returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.food_save_serving(%L::uuid, %L::jsonb)', p_op, p_in));
$$;
create temp table f as select tap.food_of(:c3, '7e193000-0000-4000-8000-000000000001') as mine,
  tap.food_of(:c4, '7e193000-0000-4000-8000-000000000002') as theirs;
create function tap.sin(p_food uuid, p_grams text default '90') returns jsonb language sql as $$
  select jsonb_build_object('foodId', p_food, 'name', ' 1 cană ', 'grams', p_grams);
$$;
create function tap.n() returns bigint language sql as $$ select count(*) from public.food_personal_servings $$;

select is(tap.as_role('anon', null, 'select public.food_save_serving(gen_random_uuid(), ''{}''::jsonb)')->>'sqlstate',
  '42501', 'T-020 anon cannot save');
select is(tap.as_role('anon', null, 'select count(*) from public.food_personal_servings')->>'sqlstate', '42501',
  'T-020 anon reads nothing');
select is(tap.serve(null, '7e193000-0000-4000-8000-000000000003', tap.sin((select mine from f))) #>> '{error,kind}',
  'unauthenticated', 'a save without an actor is refused');
select is(tap.serve(:nc, '7e193000-0000-4000-8000-000000000004', tap.sin((select mine from f))) #>> '{error,kind}',
  'consent_required', 'the consent gate refuses');

create temp table s1 as select tap.serve(:c3, '7e193000-0000-4000-8000-000000000010', tap.sin((select mine from f))) as r;
select is((select (r #> '{value}') - 'id' - 'createdAt' - 'foodId' - 'clientId' from s1),
  '{"name": "1 cană", "grams": "90", "preparationState": "not_stated"}'::jsonb, 'a serving of the own food saves');
select is((select r #>> '{value,clientId}' from s1), '7e000000-0000-4000-8000-0000000000c3',
  'the actor is the session account');
select is(tap.serve(:c3, '7e193000-0000-4000-8000-000000000010', tap.sin((select mine from f))), (select r from s1),
  'the same operation id answers the first result');
select is(tap.n(), 1::bigint, 'and saves once');
select is(tap.serve(:c3, '7e193000-0000-4000-8000-000000000010', tap.sin((select mine from f), '91')) #>> '{error,kind}',
  'operation_conflict', 'the same id with another payload conflicts');

select is(tap.serve(:c3, gen_random_uuid(), tap.sin((select mine from f), g.v)) #> '{error}',
  '{"kind": "invalid", "field": "grams", "code": "positive"}'::jsonb, 'grams ' || g.v || ' is refused')
from (values ('0'), ('-5'), ('NaN'), ('abc')) g(v);
select is(tap.serve(:c3, gen_random_uuid(), tap.sin((select theirs from f))) #>> '{error,kind}', 'not_found',
  'another client''s food is not_found');
select is(tap.serve(:c3, gen_random_uuid(), tap.sin(gen_random_uuid())) #>> '{error,kind}', 'not_found',
  'an unknown food answers the same');
select is(tap.serve(:c3, gen_random_uuid(), tap.sin((select mine from f)) || '{"name": "  "}') #>> '{error,field}', 'name',
  'a blank name is refused');
select is(tap.serve(:c3, gen_random_uuid(), tap.sin((select mine from f)) || '{"foodId": "abc"}') #> '{error}',
  '{"kind": "invalid", "field": "foodId", "code": "invalid"}'::jsonb, 'a malformed food id is typed invalid');
select is(tap.n(), 1::bigint, 'refused saves store nothing');

select is(tap.as_role('authenticated', :c3, 'insert into public.food_personal_servings default values')->>'sqlstate',
  '42501', 'T-018 a direct insert is refused');
select is(tap.as_role('authenticated', :c3, 'update public.food_personal_servings set grams = 1')->>'sqlstate', '42501',
  'T-018 a direct update is refused');
select is(tap.as_role('authenticated', :c3, 'delete from public.food_personal_servings')->>'sqlstate', '42501',
  'T-018 a direct delete is refused');
select is(tap.call(:c3, 'select count(*) from public.food_personal_servings'), '1', 'the owner reads her serving');
select is(tap.call(:c4, 'select count(*) from public.food_personal_servings'), '0', 'T-010 another account reads none');
select is(tap.call(:t, 'select count(*) from public.food_personal_servings'), '1',
  'ADR-043 the trainer with the nutrition grant reads the serving');
select is(tap.call(:t2, 'select count(*) from public.food_personal_servings'), '0',
  'T-010 a trainer with no connection reads none');
select is(tap.as_role('authenticated', :t, 'delete from public.food_personal_servings')->>'sqlstate', '42501',
  'BR-046 the trainer writes nothing');
select throws_ok(format($q$ insert into public.food_personal_servings (food_id, client_id, name, grams,
    created_operation_id) values (%L, %L, 'x', 1, gen_random_uuid()) $q$, (select theirs from f),
    '7e000000-0000-4000-8000-0000000000c3'), '23503', null, 'the composite foreign key refuses another client''s food');
select throws_ok(format($q$ insert into public.food_personal_servings (food_id, client_id, name, grams,
    created_operation_id) values (%L, %L, 'x', 0, gen_random_uuid()) $q$, (select mine from f),
    '7e000000-0000-4000-8000-0000000000c3'), '23514', null, 'the table refuses grams of 0');

select ok(exists (select 1 from pg_index i join pg_attribute a on a.attrelid = i.indrelid and a.attnum = i.indkey[0]
  where i.indexrelid = 'public.food_personal_servings_client'::regclass and a.attname = 'client_id'),
  'T-199 the personal servings index leads with client_id');

-- Task 194 (F-030, ADR-009): mass only, so a food per 100 mL takes no serving.
create temp table ml as select (tap.call(:c3, format('select public.food_save_personal_food(%L::uuid, %L::jsonb)',
  gen_random_uuid(), '{"name":"Lapte","basis":"per_100_ml","energyUnit":"kcal","energyValue":"60","entryZone":"Europe/Bucharest"}'))
  #>> '{value,id}')::uuid as id;
select isnt((select id from ml), null, 'a food per 100 mL saves');
select is(tap.serve(:c3, gen_random_uuid(), tap.sin((select id from ml))) #> '{error}',
  '{"kind": "invalid", "field": "foodId", "code": "mass_only"}'::jsonb, 'Task 194 a food per 100 mL is refused');
select is((select count(*) from public.food_personal_servings where food_id = (select id from ml)), 0::bigint,
  'Task 194 and no serving is stored for it');

-- ADR-043: a serving follows its food, and the grant.
select tap.serve(:c2, gen_random_uuid(), tap.sin(tap.food_of(:c2, gen_random_uuid())));
select is(tap.call(:t, format('select count(*) from public.food_personal_servings where client_id = %L', :c2)), '0',
  'ADR-043 no nutrition grant: no serving');
update public.food_personal_foods set deleted_at = now() where id = (select mine from f);
select is(tap.call(:t, 'select count(*) from public.food_personal_servings'), '0',
  'ADR-043 a soft-deleted food hides its serving from the trainer');
select is(tap.call(:c3, 'select count(*) from public.food_personal_servings'), '1', 'the owner still reads it');
update public.food_personal_foods set deleted_at = null where id = (select mine from f);
update public.identity_health_consents set withdrawn_at = now() where account_id = :c3 and withdrawn_at is null;
select is(tap.call(:c3, 'select count(*) from public.food_personal_servings'), '0',
  'ADR-044 the owner without consent reads none');
select is(tap.call(:t, 'select count(*) from public.food_personal_servings'), '1', 'ADR-044 the granted trainer still does');
select is(tap.call(:c3, format('select public.consent_change_grant(gen_random_uuid(), %L::uuid, ''nutrition'', '
  || '''not_shared'', 1)', :r3)) ->> 'ok', 'true', 'the client revokes the grant');
select is(tap.call(:t, 'select count(*) from public.food_personal_servings'), '0',
  'ADR-043 after revocation the trainer reads none');

select * from finish();
rollback;
