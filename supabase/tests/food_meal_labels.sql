-- Meal labels (Task 230, PT-428; PF-095; F-124; C-FO-55 food_save_meal_labels), migration 20261230010100. Owner-only:
-- reads by the owner, anon refused, a trainer with a nutrition grant reads nothing (BR-025). One operation id stores
-- one set; a stale `baseRevision` is `stale_revision` with the current revision (D-431); a label of 41 characters
-- after trim is `too_long`, 40 passes, an empty or blank one is `required`, and a refusal clamps and stores nothing
-- (ADR-012); a replace removes the old rows (owner decision G1, 2026-12-20). Synthetic accounts only (FX-01, FX-02):
-- c3 shares nutrition with trainer T.
begin;
\ir _helpers.psql
\ir _coaching_fixture.psql
select plan(30);

create function tap.save_labels(p_sub uuid, p_op uuid, p_input jsonb) returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.food_save_meal_labels(%L::uuid, %L::jsonb)', p_op, p_input));
$$;
-- The owner's stored set as the rows read it.
create function tap.stored(p_client uuid) returns jsonb language sql as $$
  select coalesce(jsonb_agg(jsonb_build_object('p', position, 'l', label, 'r', revision) order by position), '[]')
  from public.food_meal_labels where client_id = p_client $$;

-- Authorization first.
select is(tap.as_role('anon', null, $$ select public.food_save_meal_labels(gen_random_uuid(),
  '{"labels":["Mic dejun"],"baseRevision":0}'::jsonb) $$)->>'sqlstate', '42501', 'T-020 an anonymous save is refused');
select is(tap.as_role('anon', null, 'select count(*) from public.food_meal_labels')->>'sqlstate', '42501',
  'T-020 anon reads no meal label');
select is(tap.save_labels(null, '7e230000-0000-4000-8000-000000000001', '{"labels":["Mic dejun"],"baseRevision":0}')
  #>> '{error,kind}', 'unauthenticated', 'C-FO-55 a save without a signed-in actor is refused');

-- A first save: revision 1, trimmed labels in order.
create temp table s1 as select tap.save_labels(:c3, '7e230000-0000-4000-8000-000000000010',
  '{"labels":["  Mic dejun ","Prânz","Cină"],"baseRevision":0}') as r;
select is((select r #> '{value}' from s1), '{"labels": ["Mic dejun", "Prânz", "Cină"], "revision": 1}'::jsonb,
  'C-FO-55 a first save answers the trimmed labels and revision 1');
select is(tap.stored('7e000000-0000-4000-8000-0000000000c3'),
  '[{"p": 1, "l": "Mic dejun", "r": 1}, {"p": 2, "l": "Prânz", "r": 1}, {"p": 3, "l": "Cină", "r": 1}]'::jsonb,
  'C-FO-55 three rows are stored in meal order, each with the set revision');

-- Replay with the same operation id stores one set; another payload under the id is a conflict.
select is(tap.save_labels(:c3, '7e230000-0000-4000-8000-000000000010',
  '{"labels":["  Mic dejun ","Prânz","Cină"],"baseRevision":0}'), (select r from s1),
  'BR-019 a retry with the same operation id answers the first result');
select is((select count(*) from public.food_meal_labels where client_id = '7e000000-0000-4000-8000-0000000000c3'), 3::bigint,
  'BR-019 the retry stored one set of three rows');
select is(tap.save_labels(:c3, '7e230000-0000-4000-8000-000000000010', '{"labels":["Altceva"],"baseRevision":0}')
  #>> '{error,kind}', 'operation_conflict', 'T-026 the same id with another payload is operation_conflict');
select is((select count(*) from public.food_meal_labels where client_id = '7e000000-0000-4000-8000-0000000000c3'), 3::bigint,
  'T-026 the conflict stored nothing');

-- Stale base revision: the current revision, nothing written.
select is(tap.save_labels(:c3, '7e230000-0000-4000-8000-000000000011', '{"labels":["Gustare"],"baseRevision":0}') #> '{error}',
  '{"kind": "stale_revision", "current": ["Mic dejun", "Prânz", "Cină"], "currentRevision": 1}'::jsonb,
  'T-025 a stale base revision answers stale_revision with the current revision and set');
select is(tap.stored('7e000000-0000-4000-8000-0000000000c3') #>> '{0,l}', 'Mic dejun', 'T-025 the stale save changed nothing');
select is(tap.save_labels(:c3, '7e230000-0000-4000-8000-000000000012', '{"labels":["Gustare"],"baseRevision":5}')
  #>> '{error,currentRevision}', '1', 'T-025 a base revision ahead of the stored one is stale too');

-- A replace removes the old rows and adds one revision.
select is(tap.save_labels(:c3, '7e230000-0000-4000-8000-000000000013', '{"labels":["Gustare","Cină târzie"],"baseRevision":1}')
  #> '{value}', '{"labels": ["Gustare", "Cină târzie"], "revision": 2}'::jsonb, 'C-FO-55 a replace adds one revision');
select is(tap.stored('7e000000-0000-4000-8000-0000000000c3'),
  '[{"p": 1, "l": "Gustare", "r": 2}, {"p": 2, "l": "Cină târzie", "r": 2}]'::jsonb,
  'C-FO-55 the old three rows are gone and the new two hold revision 2');

-- Length: 40 characters after trim pass (multi-byte counted by characters), 41 are refused, nothing clamped.
select is(tap.save_labels(:c3, '7e230000-0000-4000-8000-000000000020',
  jsonb_build_object('labels', jsonb_build_array(' ' || repeat('ă', 40) || ' '), 'baseRevision', 2)) #>> '{value,revision}', '3',
  'G1 a label of 40 characters (80 bytes) after trim is saved');
select is((select char_length(label) from public.food_meal_labels where client_id = '7e000000-0000-4000-8000-0000000000c3'), 40,
  'G1 the stored label holds all 40 characters');
select is(tap.save_labels(:c3, '7e230000-0000-4000-8000-000000000021',
  jsonb_build_object('labels', jsonb_build_array('Cină', repeat('ă', 41)), 'baseRevision', 3)) #> '{error}',
  '{"kind": "invalid", "field": "labels", "code": "too_long", "max": 40, "index": 2}'::jsonb,
  'G1 QG-15 a label of 41 characters is too_long with its index and the maximum');
select is(tap.stored('7e000000-0000-4000-8000-0000000000c3') #>> '{0,l}', repeat('ă', 40),
  'G1 ADR-012 the refusal stored nothing and clamped nothing: the 40-character set stays');

-- Empty and blank labels, a non-string label, an empty list, a missing or bad base revision.
select is(tap.save_labels(:c3, '7e230000-0000-4000-8000-000000000022', '{"labels":["Mic dejun","   "],"baseRevision":3}') #> '{error}',
  '{"kind": "invalid", "field": "labels", "code": "required", "index": 2}'::jsonb, 'G1 a blank label is required with its index');
select is(tap.save_labels(:c3, '7e230000-0000-4000-8000-000000000023', '{"labels":[""],"baseRevision":3}') #>> '{error,code}',
  'required', 'G1 an empty label is required');
select is(tap.save_labels(:c3, '7e230000-0000-4000-8000-000000000024', '{"labels":["Mic dejun",7],"baseRevision":3}') #> '{error}',
  '{"kind": "invalid", "field": "labels", "code": "required", "index": 2}'::jsonb, 'C-FO-55 a label that is not text is refused');
select is(tap.save_labels(:c3, '7e230000-0000-4000-8000-000000000025', '{"labels":[],"baseRevision":3}') #> '{error}',
  '{"kind": "invalid", "field": "labels", "code": "required"}'::jsonb, 'C-FO-55 an empty list is refused');
select is(tap.save_labels(:c3, '7e230000-0000-4000-8000-000000000026', '{"labels":["Mic dejun"]}') #> '{error}',
  '{"kind": "invalid", "field": "baseRevision", "code": "required"}'::jsonb, 'C-FO-55 a missing base revision is refused');
select is(tap.save_labels(:c3, '7e230000-0000-4000-8000-000000000027', '{"labels":["Mic dejun"],"baseRevision":"3"}') #>> '{error,field}',
  'baseRevision', 'C-FO-55 a base revision that is not a number is refused');
select is(tap.stored('7e000000-0000-4000-8000-0000000000c3') #>> '{0,r}', '3', 'C-FO-55 all refusals left revision 3 in place');

-- Owner-only (BR-025).
select is(tap.call(:c3, 'select count(*) from public.food_meal_labels'), '1', 'the owner reads her set');
select is(tap.call(:t, 'select count(*) from public.food_meal_labels'), '0',
  'T-010 BR-025 a trainer with a nutrition grant reads no meal label');
select is(tap.call(:c4, 'select count(*) from public.food_meal_labels'), '0', 'T-010 another account reads no meal label');
select is(tap.save_labels(:c4, '7e230000-0000-4000-8000-000000000030', '{"labels":["Al meu"],"baseRevision":0}') #>> '{value,revision}',
  '1', 'another account keeps its own set from revision 0, independent of the owner''s');
select is(tap.as_role('authenticated', '7e000000-0000-4000-8000-0000000000c3', $$ insert into public.food_meal_labels
  (client_id, position, label, revision, last_operation_id) values ('7e000000-0000-4000-8000-0000000000c3', 9, 'x', 1,
  gen_random_uuid()) $$)->>'sqlstate', '42501', 'T-018 a direct insert of a label is refused');

select * from finish();
rollback;
