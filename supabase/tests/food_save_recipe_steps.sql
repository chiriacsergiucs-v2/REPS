-- The step write (Tasks 178 and 179; F-114; C-FO-100 `food_save_recipe_steps`), migration 20261231150000. Owner-only,
-- the list order is the stored order, a replay writes once, a stale revision and each refused field store nothing, no
-- direct write on the table, and the health consent gate (ADR-010, ADR-012, ADR-025, ADR-028). T-018, T-020. FX-01.
begin;
\ir _helpers.psql
\ir _coaching_fixture.psql
select plan(26);

\set r1  '''e1500000-0000-4000-8000-0000000000b1'''
\set op1 '''e1500000-0000-4000-8000-000000000001'''

insert into public.food_recipes (id, client_id, name, batch_weight_grams, entry_zone, entry_date, created_operation_id)
values (:r1, :c3, 'Alfa', 800, 'Europe/Bucharest', '2026-12-08', gen_random_uuid());

create function tap.steps(p_sub uuid, p_op uuid, p_input jsonb) returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.food_save_recipe_steps(%L::uuid, %L::jsonb)', p_op, p_input)) $$;
create function tap.input(p_base int, p_steps jsonb) returns jsonb language sql immutable as $$
  select jsonb_build_object('recipeId', 'e1500000-0000-4000-8000-0000000000b1', 'baseRevision', p_base,
    'steps', p_steps) $$;
-- A new operation of the owner against the current revision (2 after the first save).
create function tap.try(p_steps jsonb) returns jsonb language sql as $$
  select tap.steps('7e000000-0000-4000-8000-0000000000c3', gen_random_uuid(), tap.input(2, p_steps)) -> 'error' $$;
create function tap.stored() returns jsonb language sql as $$
  select coalesce(jsonb_agg(jsonb_build_array(position, text, minutes) order by position), '[]'::jsonb)
    from public.food_recipe_steps where recipe_id = 'e1500000-0000-4000-8000-0000000000b1' $$;

\set first '''[{"text": "  Spala. ", "minutes": 5}, {"text": "Fierbe."}]'''

create temp table s1 as select tap.steps(:c3, :op1, tap.input(1, :first::jsonb)) r;
select is((select r -> 'value' from s1), jsonb_build_object('recipeId', :r1, 'revision', 2),
  'the owner saves; the recipe revision moves on');
select is(tap.stored(), '[[1, "Spala.", 5], [2, "Fierbe.", null]]'::jsonb, 'positions follow the list; text is trimmed');
select is(tap.steps(:c3, :op1, tap.input(1, :first::jsonb)), (select r from s1), 'a replay answers the first result');
select is((select revision from public.food_recipes where id = :r1), 2, 'and writes once');
select is(tap.steps(:c3, :op1, tap.input(1, '[]')) #>> '{error,kind}', 'operation_conflict',
  'the same operation id with another list is a conflict');

create temp table old as select tap.steps(:c3, gen_random_uuid(), tap.input(1, '[]')) r;
select is((select r #>> '{error,kind}' from old), 'stale_revision', 'an old revision is refused');
select is((select r #>> '{error,currentRevision}' from old), '2', 'and answers the current one');

select is(tap.try('[{"text": "a"}, {"text": "  "}]'),
  '{"kind": "invalid", "field": "text", "code": "required", "line": 2}'::jsonb, 'a blank step names its number');
select is(tap.try(jsonb_build_array(jsonb_build_object('text', repeat('a', 2001)))) ->> 'code', 'too_long',
  '2001 characters are refused');
select is(tap.try('[{"text": "a", "minutes": 1.5}]') ->> 'code', 'whole', 'part minutes are refused');
select is(tap.try('[{"text": "a", "minutes": -1}]') ->> 'field', 'minutes', 'negative minutes are refused');
select is(tap.try((select jsonb_agg(jsonb_build_object('text', 'a')) from generate_series(1, 101))) ->> 'code',
  'too_many', '101 steps are refused');
select is(tap.try('"a"') ->> 'field', 'steps', 'steps must be a list');
select is(tap.steps(:c3, gen_random_uuid(), '{"recipeId": "x", "baseRevision": 2, "steps": []}') #>> '{error,field}',
  'recipeId', 'a recipe id that is not a uuid is refused');
select is(tap.steps(:c3, gen_random_uuid(), tap.input(2, '[]') - 'baseRevision') #>> '{error,field}', 'baseRevision',
  'the base revision is required');
select is(tap.steps(:c3, null, tap.input(2, '[]')) #>> '{error,field}', 'operationId', 'the operation id is required');

select is(tap.steps(:c4, gen_random_uuid(), tap.input(2, '[]')) #>> '{error,kind}', 'not_found',
  'T-018 another account: not_found');
select is(tap.steps(:t, gen_random_uuid(), tap.input(2, '[]')) #>> '{error,kind}', 'not_found',
  'the trainer with a nutrition grant: not_found');
select is(tap.as_role('anon', null, format('select public.food_save_recipe_steps(gen_random_uuid(), %L::jsonb)',
  tap.input(2, '[]'))) ->> 'sqlstate', '42501', 'T-020 anon may not call it');
select is(tap.as_role('authenticated', :c3, format('insert into public.food_recipe_steps (recipe_id, client_id,
  position, text) values (%L, %L, 9, ''x'') returning to_jsonb(position)', :r1, :c3)) ->> 'sqlstate', '42501',
  'the owner cannot insert a step directly');
select is(tap.as_role('authenticated', :c3, 'delete from public.food_recipe_steps returning to_jsonb(position)')
  ->> 'sqlstate', '42501', 'nor delete one directly');
select is(tap.stored(), '[[1, "Spala.", 5], [2, "Fierbe.", null]]'::jsonb, 'every refusal stored nothing');

select is(tap.steps(:c3, gen_random_uuid(), tap.input(2, '[]')) #>> '{value,revision}', '3', 'an empty list is saved');
select is(tap.stored(), '[]'::jsonb, 'and removes every step');

update public.identity_health_consents set withdrawn_at = now() where account_id = :c3 and withdrawn_at is null;
select is(tap.steps(:c3, gen_random_uuid(), tap.input(3, '[{"text": "a"}]')) #>> '{error,kind}', 'consent_required',
  'ADR-028 without a current health consent the write is refused');
select is(tap.stored(), '[]'::jsonb, 'and nothing is stored');

select * from finish();
rollback;
