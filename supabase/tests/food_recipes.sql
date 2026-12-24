-- food_recipes, food_recipe_ingredients and food_save_recipe (Task 142; C-FO-65; F-099), migration 20261231092700.
-- Trainer read through the nutrition grant (ADR-043, migration 20261231096100). Synthetic accounts only: c3 shares
-- nutrition with trainer T, c2 does not, T2 has no connection. Source link: Task 279, migration 20261231096700.
-- Cook time and cost level: Task 324, migration 20261231096710.
begin;
\ir _helpers.psql
\ir _coaching_fixture.psql
select plan(87);

select tap.new_account_without_consent('7e000000-0000-4000-8000-0000000000d1', 'recipe-noconsent@example.test');
\set nc '''7e000000-0000-4000-8000-0000000000d1'''

create function tap.food_of(p_sub uuid, p_name text) returns uuid language sql as $$
  select (tap.call(p_sub, format('select public.food_save_personal_food(gen_random_uuid(), %L::jsonb)',
    jsonb_build_object('name', p_name, 'basis', 'per_100_g', 'energyUnit', 'kcal', 'energyValue', '100',
      'entryZone', 'Europe/Bucharest'))) #>> '{value,id}')::uuid;
$$;
create function tap.recipe(p_sub uuid, p_op uuid, p_in jsonb) returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.food_save_recipe(%L::uuid, %L::jsonb)', p_op, p_in));
$$;
create temp table f as select tap.food_of(:c3, 'Orez') as a, tap.food_of(:c3, 'Lapte') as b,
  tap.food_of(:c4, 'Altul') as theirs;
create function tap.rin(p_lines jsonb, p_weight text default '500', p_name text default 'Orez cu lapte')
returns jsonb language sql as $$
  select jsonb_build_object('name', p_name, 'batchWeightGrams', p_weight, 'ingredients', p_lines,
    'entryZone', 'Europe/Bucharest');
$$;
create function tap.ln(p_food uuid, p_grams text) returns jsonb language sql as $$
  select jsonb_build_object('foodId', p_food, 'grams', p_grams);
$$;
create function tap.counts() returns text language sql as $$
  select (select count(*) from public.food_recipes) || '/' || (select count(*) from public.food_recipe_ingredients)
$$;
create temp table two as select jsonb_build_array(tap.ln((select a from f), '100.50'), tap.ln((select b from f), '400')) l;

select is(tap.as_role('anon', null, 'select public.food_save_recipe(gen_random_uuid(), ''{}''::jsonb)')->>'sqlstate',
  '42501', 'T-020 anon cannot save');
select is((select count(*) from unnest(array['food_recipes', 'food_recipe_ingredients']) t
  where tap.as_role('anon', null, format('select count(*) from public.%I', t))->>'sqlstate' = '42501'), 2::bigint,
  'T-020 anon reads neither table');
select is(tap.recipe(null, gen_random_uuid(), tap.rin((select l from two))) #>> '{error,kind}', 'unauthenticated',
  'a save without an actor is refused');
select is(tap.recipe(:nc, gen_random_uuid(), tap.rin((select l from two))) #>> '{error,kind}', 'consent_required',
  'the consent gate refuses');

-- Refusals store nothing.
select is(tap.recipe(:c3, gen_random_uuid(), tap.rin((select l from two), w.v)) #> '{error}',
  '{"kind": "invalid", "field": "batchWeightGrams", "code": "positive"}'::jsonb, 'batch weight ' || w.v || ' is refused')
from (values ('0'), ('-1'), ('NaN')) w(v);
select is(tap.recipe(:c3, gen_random_uuid(), tap.rin('[]')) #>> '{error,field}', 'ingredients', 'no ingredient is refused');
select is(tap.recipe(:c3, gen_random_uuid(), tap.rin((select l from two), '500', ' ')) #>> '{error,field}', 'name',
  'a blank name is refused');
select is(tap.recipe(:c3, gen_random_uuid(), tap.rin(jsonb_build_array(tap.ln((select a from f), '10'),
    tap.ln((select theirs from f), '10')))) #> '{error}', '{"kind": "not_found", "line": 2}'::jsonb,
  'another client''s food is not_found with the line');
select is(tap.recipe(:c3, gen_random_uuid(), tap.rin(jsonb_build_array(tap.ln((select a from f), '0')))) #> '{error}',
  '{"kind": "invalid", "field": "grams", "code": "positive", "line": 1}'::jsonb, 'an ingredient of 0 g is refused');
select is(tap.recipe(:c3, gen_random_uuid(), tap.rin((select l from two)) - 'entryZone') #> '{error}',
  '{"kind": "invalid", "field": "entryZone", "code": "unknown_zone"}'::jsonb, 'ADR-043 a create without a zone is refused');
select is(tap.counts(), '0/0', 'every refusal stored nothing');

-- Create, replay.
create temp table r1 as select tap.recipe(:c3, '7e142000-0000-4000-8000-000000000001', tap.rin((select l from two))) r;
select is((select jsonb_build_object('ok', r->>'ok', 'w', r #>> '{value,batchWeightGrams}', 'rev', r #>> '{value,revision}',
    'first', r #>> '{value,ingredients,0,grams}') from r1),
  '{"ok": "true", "w": "500", "rev": "1", "first": "100.5"}'::jsonb, 'the recipe and its lines are saved');
select is(tap.counts(), '1/2', 'one recipe, two lines');
select is(tap.recipe(:c3, '7e142000-0000-4000-8000-000000000001', tap.rin((select l from two))), (select r from r1),
  'the same operation id answers the first result');
select is(tap.counts(), '1/2', 'and saves once');

-- Revise.
create function tap.rev(p_base text, p_lines jsonb) returns jsonb language sql as $$
  select tap.rin(p_lines, '600', 'Nou') || jsonb_build_object('recipeId', (select r #>> '{value,id}' from r1),
    'baseRevision', p_base);
$$;
create temp table r2 as select tap.recipe(:c3, gen_random_uuid(),
  tap.rev('1', jsonb_build_array(tap.ln((select b from f), '200')))) r;
select is((select r #>> '{value,revision}' from r2), '2', 'a revise bumps the revision');
select is(tap.counts(), '1/1', 'and replaces the lines');
create temp table stale as select tap.recipe(:c3, gen_random_uuid(), tap.rev('1', (select l from two))) r;
select is((select r #>> '{error,kind}' from stale), 'stale_revision', 'a stale base answers stale_revision');
select is((select r #>> '{error,current,name}' from stale), 'Nou', 'with the current value');
select is(tap.counts(), '1/1', 'and changes nothing');
select is(tap.recipe(:c3, gen_random_uuid(), tap.rev('2', jsonb_build_array(tap.ln((select theirs from f), '1'))))
  #>> '{error,kind}', 'not_found', 'a revise with a foreign ingredient is refused');
select is(tap.counts(), '1/1', 'and keeps the old lines');
select is(tap.recipe(:c4, gen_random_uuid(), tap.rev('2', jsonb_build_array(tap.ln((select theirs from f), '1'))))
  #>> '{error,kind}', 'not_found', 'T-010 another account cannot revise the recipe');

-- Task 279: the source link. A recipe without one saved above (r1); it stays empty.
select is((select r #> '{value,sourceUrl}' from r1), 'null'::jsonb, 'T-204 a recipe without a link saves');
create function tap.linked(p_url jsonb) returns jsonb language sql as $$
  select tap.rev((select revision::text from public.food_recipes), jsonb_build_array(tap.ln((select b from f), '200')))
    || jsonb_build_object('sourceUrl', p_url);
$$;
select is(tap.recipe(:c3, gen_random_uuid(), tap.linked(to_jsonb(w.v))) #> '{error}',
  '{"kind": "invalid", "field": "sourceUrl", "code": "invalid"}'::jsonb, 'the address is refused: ' || w.label)
from (values ('http://example.test/a', 'not https'), ('example.test', 'no scheme'), ('https://', 'no host'),
  ('https:///path', 'empty host'), ('https://exa mple.test', 'a space'), ('HTTPS://example.test', 'upper case scheme'),
  ('', 'empty text'), (E'https://example.test/a\n', 'a line break'),
  ('https://user@example.test/a', 'userinfo'), ('https://user:secret@example.test', 'userinfo with a password'),
  ('https://example.test@other.test/a', 'userinfo that looks like a host')) w(v, label);
select is(tap.recipe(:c3, gen_random_uuid(), tap.linked('5')) #>> '{error,code}', 'invalid', 'a number is refused');
select is(tap.recipe(:c3, gen_random_uuid(), tap.linked(to_jsonb('https://example.test/' || repeat('a', 2000))))
  #>> '{error,code}', 'too_long', 'an address over 2000 characters is refused');
select is((select revision || '/' || coalesce(source_url, '-') from public.food_recipes), '2/-',
  'every refused address stored nothing');
select is(tap.recipe(:c3, gen_random_uuid(), tap.linked('"https://example.test/r?id=1#top"')) #>> '{value,sourceUrl}',
  'https://example.test/r?id=1#top', 'a valid https address is stored');
select is((select source_url from public.food_recipes), 'https://example.test/r?id=1#top', 'in the column');
select is(tap.recipe(:c3, gen_random_uuid(), tap.rev('3', jsonb_build_array(tap.ln((select b from f), '200'))))
  #>> '{value,sourceUrl}',
  'https://example.test/r?id=1#top', 'a revise that does not send the link keeps it');
select is(tap.recipe(:c3, gen_random_uuid(), tap.linked('null')) #> '{value,sourceUrl}', 'null'::jsonb,
  'JSON null removes the link');
select throws_ok($q$ update public.food_recipes set source_url = 'http://example.test' $q$, '23514', null,
  'the column check refuses a non-https value');
select ok((select prosrc !~* '(http_|net\.|extensions\.http|dblink)' from pg_proc
  where oid = 'public.food_save_recipe(uuid,jsonb)'::regprocedure), 'the command makes no request to the address');

-- Task 324: cook time and cost level. The recipe above has neither.
select is((select r #>> '{value,cookMinutes}' is null and r #>> '{value,costLevel}' is null and r -> 'value' ? 'cookMinutes'
  and r -> 'value' ? 'costLevel' from r1), true, 'a recipe saves with both empty');
create function tap.timed(p_extra jsonb) returns jsonb language sql as $$
  select tap.rev((select revision::text from public.food_recipes), jsonb_build_array(tap.ln((select b from f), '200')))
    || p_extra;
$$;
select is(tap.recipe(:c3, gen_random_uuid(), tap.timed(w.v::jsonb)) #>> '{error,field}', w.field, 'refused: ' || w.v)
from (values ('{"cookMinutes": -1}', 'cookMinutes'), ('{"cookMinutes": 1.5}', 'cookMinutes'),
  ('{"cookMinutes": ""}', 'cookMinutes'), ('{"cookMinutes": 1000000000}', 'cookMinutes'),
  ('{"costLevel": "cheapest"}', 'costLevel'), ('{"costLevel": 1}', 'costLevel')) w(v, field);
select is((select jsonb_build_array(r #> '{value,cookMinutes}', r #> '{value,costLevel}') from
    (select tap.recipe(:c3, gen_random_uuid(), tap.timed('{"cookMinutes": 25, "costLevel": "medium"}')) r) x),
  '[25, "medium"]'::jsonb, 'both values are stored');
select is((select jsonb_build_array(r #> '{value,cookMinutes}', r #> '{value,costLevel}') from
    (select tap.recipe(:c3, gen_random_uuid(), tap.timed('{}')) r) x),
  '[25, "medium"]'::jsonb, 'a revise that sends neither keeps them');
select is((select jsonb_build_array(r #> '{value,cookMinutes}', r #> '{value,costLevel}') from
    (select tap.recipe(:c3, gen_random_uuid(), tap.timed('{"cookMinutes": null, "costLevel": null}')) r) x),
  '[null, null]'::jsonb, 'JSON null removes them');
select throws_ok($q$ update public.food_recipes set cost_level = 'free' $q$, '23514', null, 'the cost band check');

-- Direct writes and reads.
select is((select count(*) from unnest(array['food_recipes', 'food_recipe_ingredients']) t
  cross join unnest(array['insert into public.%I default values', 'update public.%I set id = id',
    'delete from public.%I']) q
  where tap.as_role('authenticated', :c3, format(q, t))->>'sqlstate' = '42501'), 6::bigint,
  'T-018 direct insert, update and delete are refused on both tables');
select is(tap.call(:c3, 'select count(*) from public.food_recipes'), '1', 'the owner reads her recipe');
select is(tap.call(:c4, 'select count(*) from public.food_recipes'), '0', 'T-010 another account reads no recipe');
select is((select entry_date from public.food_recipes), (select (created_at at time zone 'Europe/Bucharest')::date
  from public.food_recipes), 'ADR-043 entry_date is the civil date of created_at, kept by the revise');
select throws_ok(format($q$ insert into public.food_recipe_ingredients (recipe_id, client_id, food_id, position, grams)
    values (%L, %L, %L, 9, 1) $q$, (select r #>> '{value,id}' from r1), '7e000000-0000-4000-8000-0000000000c3',
    (select theirs from f)), '23503', null, 'the composite foreign key refuses another client''s food');

select ok(exists (select 1 from pg_index i join pg_attribute a on a.attrelid = i.indrelid and a.attnum = i.indkey[0]
  where i.indexrelid = 'public.food_recipes_client'::regclass and a.attname = 'client_id'),
  'T-199 the recipes index leads with client_id');
select ok(exists (select 1 from pg_index i join pg_attribute a on a.attrelid = i.indrelid and a.attnum = i.indkey[0]
  where i.indexrelid = 'public.food_recipe_ingredients_client'::regclass and a.attname = 'client_id'),
  'T-199 the recipe ingredients index leads with client_id');

-- ADR-043: the trainer read. c3 shares nutrition with T.
create function tap.seen(p_sub uuid) returns text language sql as $$
  select tap.call(p_sub, 'select to_jsonb((select count(*) from public.food_recipes) || ''/'' || '
    || '(select count(*) from public.food_recipe_ingredients))') #>> '{}';
$$;
select is(tap.seen(:t), '1/1', 'ADR-043 the trainer with the nutrition grant reads the recipe and its line');
select is(tap.seen(:t2), '0/0', 'T-010 a trainer with no connection reads neither');
select is((select count(*) from unnest(array['insert into public.%I default values', 'update public.%I set id = id',
    'delete from public.%I']) q cross join unnest(array['food_recipes', 'food_recipe_ingredients']) t
  where tap.as_role('authenticated', :t, format(q, t))->>'sqlstate' = '42501'), 6::bigint,
  'BR-046 the trainer writes nothing');
select is(tap.recipe(:t, gen_random_uuid(), tap.rev('8', jsonb_build_array(tap.ln((select a from f), '1'))))
  #>> '{error,kind}', 'not_found', 'BR-046 nor through the command');

-- A line whose food was soft-deleted stays readable; the food does not (decision 4).
update public.food_personal_foods set deleted_at = now() where id = (select b from f);
select is(tap.seen(:t), '1/1', 'ADR-043 the line of a soft-deleted food is still read');
select is(tap.call(:t, format('select count(*) from public.food_personal_foods where id = %L', (select b from f))), '0',
  'and the food itself is not');
update public.food_personal_foods set deleted_at = null where id = (select b from f);

-- Health consent gates the owner's read only (ADR-044 decision 4).
update public.identity_health_consents set withdrawn_at = now() where account_id = :c3 and withdrawn_at is null;
select is(tap.seen(:c3), '0/0', 'ADR-044 the owner without consent reads neither');
select is(tap.seen(:t), '1/1', 'ADR-044 the granted trainer still does');

-- Revocation applies on the next read.
select is(tap.call(:c3, format('select public.consent_change_grant(gen_random_uuid(), %L::uuid, ''nutrition'', '
  || '''not_shared'', 1)', :r3)) ->> 'ok', 'true', 'the client revokes the grant');
select is(tap.seen(:t), '0/0', 'ADR-043 after revocation the trainer reads neither');

-- A line follows its recipe: C2 shares workouts only, so her recipe and line are unreadable.
select tap.recipe(:c2, gen_random_uuid(), tap.rin(jsonb_build_array(tap.ln(tap.food_of(:c2, 'Ovaz'), '50'))));
select is(tap.seen(:t), '0/0', 'ADR-043 no nutrition grant: no recipe, no line');
select is(tap.seen(:c2), '1/1', 'and the owner reads her own');

-- Task 143 acceptance 4: a per-100-mL food cannot be a recipe line (its grams would cross mass and volume).
update public.identity_health_consents set withdrawn_at = null where account_id = :c3;
create temp table ml as select (tap.call(:c3, format('select public.food_save_personal_food(gen_random_uuid(), %L::jsonb)',
  jsonb_build_object('name', 'Suc', 'basis', 'per_100_ml', 'energyUnit', 'kcal', 'energyValue', '40',
    'entryZone', 'Europe/Bucharest'))) #>> '{value,id}')::uuid as id;
select is(tap.recipe(:c3, gen_random_uuid(), tap.rin(jsonb_build_array(tap.ln((select id from ml), '10')))) #>> '{error,code}',
  'mass_only', 'a per-100-mL food is refused as a recipe line');

-- A food used by a recipe line keeps its basis: the line's grams would cross mass and volume (Task 143 acceptance 4).
create function tap.rebase(p_food uuid, p_basis text, p_name text default 'Lapte') returns jsonb language sql as $$
  select tap.call('7e000000-0000-4000-8000-0000000000c3'::uuid,
    format('select public.food_save_personal_food(gen_random_uuid(), %L::jsonb)', jsonb_build_object('foodId', p_food,
      'baseRevision', (select revision from public.food_personal_foods where id = p_food), 'name', p_name,
      'basis', p_basis, 'energyUnit', 'kcal', 'energyValue', '100')));
$$;
select is(tap.rebase((select b from f), 'per_100_ml') #> '{error}',
  '{"kind": "invalid", "field": "basis", "code": "in_use"}'::jsonb, 'the basis of a food used in a recipe cannot change');
select is((select basis from public.food_personal_foods where id = (select b from f)), 'per_100_g',
  'and the food keeps it');
select is(tap.rebase((select b from f), 'per_100_g', 'Lapte nou') ->> 'ok', 'true',
  'a change that keeps the basis is saved');
select is(tap.rebase((select id from ml), 'per_100_g', 'Suc') ->> 'ok', 'true', 'an unused food may change basis');
select is((select basis from public.food_personal_foods where id = (select id from ml)), 'per_100_g', 'and does');

-- kcal and kJ are never summed (BR-003): one recipe's foods share a unit, as the model refuses a mix.
create temp table kj as select (tap.call(:c3, format('select public.food_save_personal_food(gen_random_uuid(), %L::jsonb)',
  jsonb_build_object('name', 'Paine', 'basis', 'per_100_g', 'energyUnit', 'kJ', 'energyValue', '1000',
    'entryZone', 'Europe/Bucharest'))) #>> '{value,id}')::uuid as id;
create temp table before_mix as select tap.counts() n;
select is(tap.recipe(:c3, gen_random_uuid(), tap.rin(jsonb_build_array(tap.ln((select a from f), '10'),
    tap.ln((select id from kj), '10')))) #> '{error}',
  '{"kind": "invalid", "field": "energyUnit", "code": "mismatch", "line": 2}'::jsonb, 'kcal then kJ is refused');
select is(tap.recipe(:c3, gen_random_uuid(), tap.rin(jsonb_build_array(tap.ln((select id from kj), '10'),
    tap.ln((select a from f), '10')))) #>> '{error,line}', '2', 'kJ then kcal is refused at the second line');
select is(tap.counts(), (select n from before_mix), 'and neither stores anything');
select is(tap.recipe(:c3, gen_random_uuid(), tap.rin(jsonb_build_array(tap.ln((select id from kj), '10')))) ->> 'ok',
  'true', 'a recipe of kJ foods alone is saved');

-- A food a recipe uses keeps its energy unit.
create temp table used as select tap.food_of(:c3, 'Faina') as id;
select tap.recipe(:c3, gen_random_uuid(), tap.rin(jsonb_build_array(tap.ln((select id from used), '10'))));
select is(tap.call(:c3, format('select public.food_save_personal_food(gen_random_uuid(), %L::jsonb)',
  jsonb_build_object('foodId', (select id from used), 'baseRevision', 1, 'name', 'Faina', 'basis', 'per_100_g',
    'energyUnit', 'kJ', 'energyValue', '100', 'entryZone', 'Europe/Bucharest'))) #>> '{error,code}', 'in_use',
  'the energy unit of a food in a recipe cannot change');

select * from finish();
rollback;
