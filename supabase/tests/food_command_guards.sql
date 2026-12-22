-- Food command guards and values (Tasks 800 to 803; migrations 20261231080100 to 080400): the routine item keeps its
-- macros; malformed ids, revisions and flags answer typed invalid; NaN and Infinity are refused; start and reopen of a
-- fast take the per-account lock. A truly concurrent pair needs two committed sessions, which a rolled-back pgTAP file
-- cannot have: the lock and the already_open answer are asserted instead. Synthetic accounts only (FX-01).
begin;
\ir _helpers.psql
select plan(30);

select tap.new_account('e8000000-0000-4000-8000-0000000000a1', 'guards-a@example.test');
select tap.new_account('e8000000-0000-4000-8000-0000000000a2', 'guards-b@example.test');
\set a '''e8000000-0000-4000-8000-0000000000a1'''
\set b '''e8000000-0000-4000-8000-0000000000a2'''

create function tap.cmd(p_sub uuid, p_fn text, p_in jsonb) returns jsonb language sql as $$
  select tap.as_role('authenticated', p_sub, format('select public.%I(gen_random_uuid(), %L::jsonb)', p_fn, p_in)) -> 'value';
$$;
create function tap.item() returns jsonb language sql as $$
  select jsonb_build_object('foodName', 'Iaurt', 'labelEnergyValue', '60', 'energyUnit', 'kcal', 'basis', 'per_100_g',
    'portionQuantity', '150', 'weekdays', jsonb_build_array(1), 'proteinPerBasis', '10.5', 'fatPerBasis', '3',
    'carbohydratePerBasis', '4');
$$;
create function tap.macros(p_id uuid) returns text language sql as $$
  select concat_ws('/', protein_per_basis, fat_per_basis, carbohydrate_per_basis) from public.food_routine_items
  where id = p_id $$;

-- Task 800: create and replace keep the three macros.
create temp table i as select (tap.cmd(:a, 'food_save_routine_item', tap.item()) #>> '{value,id}')::uuid id;
select is(tap.macros((select id from i)), '10.5/3/4', 'a created routine item keeps its macros');
select is(tap.cmd(:a, 'food_save_routine_item', tap.item() || jsonb_build_object('itemId', (select id from i),
    'baseRevision', '1', 'proteinPerBasis', '11', 'fatPerBasis', '2', 'carbohydratePerBasis', '5')) #>> '{ok}', 'true',
  'the item is replaced');
select is(tap.macros((select id from i)), '11/2/5', 'a replaced routine item keeps the new macros');

-- Task 801: "abc" id, "x" revision, "maybe" active answer typed invalid.
create function tap.meal() returns jsonb language sql as $$
  select jsonb_build_object('name', 'Masa', 'lines', jsonb_build_array(tap.item() - 'weekdays'));
$$;
create function tap.pfood() returns jsonb language sql as $$
  select jsonb_build_object('name', 'Orez', 'basis', 'per_100_g', 'energyUnit', 'kcal', 'energyValue', '1',
    'entryZone', 'Europe/Bucharest');
$$;
select is(tap.cmd(:a, c.fn, c.body || jsonb_build_object(c.key, 'abc', 'baseRevision', '1')) #> '{error}',
  jsonb_build_object('kind', 'invalid', 'field', c.key, 'code', 'invalid'), c.fn || ' refuses the id "abc"')
from (values ('food_save_saved_meal', tap.meal(), 'mealId'), ('food_save_routine_item', tap.item(), 'itemId'),
  ('food_save_personal_food', tap.pfood(), 'foodId')) c(fn, body, key);
select is(tap.cmd(:a, c.fn, c.body || jsonb_build_object(c.key, gen_random_uuid(), 'baseRevision', 'x')) #> '{error}',
  '{"kind": "invalid", "field": "baseRevision", "code": "required"}'::jsonb, c.fn || ' refuses the revision "x"')
from (values ('food_save_saved_meal', tap.meal(), 'mealId'), ('food_save_routine_item', tap.item(), 'itemId'),
  ('food_save_personal_food', tap.pfood(), 'foodId')) c(fn, body, key);
select is(tap.cmd(:a, 'food_save_routine_item', tap.item() || '{"active": "maybe"}') #> '{error}',
  '{"kind": "invalid", "field": "active", "code": "invalid"}'::jsonb, 'a routine item refuses active "maybe"');

-- Task 802: NaN and Infinity in the label value, the portion or a macro.
create function tap.entry(p_patch jsonb) returns jsonb language sql as $$
  select jsonb_build_object('route', 'manual', 'foodName', 'x', 'labelEnergyValue', '60', 'energyUnit', 'kcal',
    'basis', 'per_100_g', 'portionQuantity', '100', 'journalDate', '2026-12-08', 'entryZone', 'Europe/Bucharest') || p_patch;
$$;
select is(tap.cmd(:a, 'food_save_entry', tap.entry(jsonb_build_object(c.k, c.v))) #> '{error}',
  jsonb_build_object('kind', 'invalid', 'field', c.field, 'code', c.code), c.k || ' ' || c.v || ' answers ' || c.code)
from (values ('portionQuantity', 'NaN', 'portionQuantity', 'positive'),
  ('portionQuantity', 'Infinity', 'portionQuantity', 'positive'),
  ('proteinPerBasis', 'NaN', 'macros', 'non_negative'), ('fatPerBasis', 'Infinity', 'macros', 'non_negative'),
  ('carbohydratePerBasis', 'NaN', 'macros', 'non_negative'),
  -- Task 874 (migration 20261231092400): the order of the NaN and size checks.
  ('labelEnergyValue', 'NaN', 'labelEnergyValue', 'required_non_negative'),
  ('labelEnergyValue', '-Infinity', 'labelEnergyValue', 'required_non_negative'),
  ('labelEnergyValue', 'Infinity', 'labelEnergyValue', 'too_large'),
  ('labelEnergyValue', '100001', 'labelEnergyValue', 'too_large')) c(k, v, field, code);
select is(tap.cmd(:a, 'food_save_entry', tap.entry('{"labelEnergyValue": "100000", "portionQuantity": "101"}'))
  #> '{error}', '{"kind": "invalid", "field": "energyValue", "code": "too_large"}'::jsonb,
  'a computed energy above 100000 is too_large');
select is((select count(*) from public.food_entries where client_id = :a), 0::bigint, 'the refused entries are not stored');
select is(tap.cmd(:a, 'food_save_entry', tap.entry('{"labelEnergyValue": "100000"}')) #>> '{ok}', 'true',
  'the boundary 100000 is accepted');

-- Task 803: the per-account fast lock.
create function tap.fast_lock(p_sub uuid) returns boolean language sql as $$
  select exists (select 1 from pg_locks, (select hashtextextended('food_fast:' || p_sub::text, 0) k) h
    where locktype = 'advisory' and pid = pg_backend_pid() and objsubid = 1
      and classid::bigint = ((h.k >> 32) & 4294967295) and objid::bigint = (h.k & 4294967295));
$$;
create function tap.start(p_sub uuid) returns jsonb language sql as $$
  select tap.as_role('authenticated', p_sub, 'select public.food_start_fast(gen_random_uuid(), ''2026-12-08 08:00+00'')')
    -> 'value';
$$;
select ok(not tap.fast_lock(:a), 'no fast lock before the start');
select is(tap.start(:a) #>> '{ok}', 'true', 'a fast starts');
select ok(tap.fast_lock(:a), 'the start holds the per-account lock until its transaction ends');
select ok(not tap.fast_lock(:b), 'another account is not locked');
select is(tap.start(:a) #>> '{error,kind}', 'already_open', 'the second start answers already_open');

insert into public.food_fasts (id, client_id, started_at, ended_at, created_operation_id) values
  ('e8000000-0000-4000-8000-0000000000f1', :b, '2026-12-06 08:00+00', '2026-12-06 20:00+00', gen_random_uuid());
create function tap.reopen(p_base int) returns jsonb language sql as $$
  select tap.as_role('authenticated', 'e8000000-0000-4000-8000-0000000000a2', format($q$ select public.food_revise_fast(
    gen_random_uuid(), 'e8000000-0000-4000-8000-0000000000f1', %s, '2026-12-06 08:00+00', null) $q$, p_base)) -> 'value';
$$;
insert into public.food_fasts (id, client_id, started_at, created_operation_id) values
  ('e8000000-0000-4000-8000-0000000000f2', :b, '2026-12-07 08:00+00', gen_random_uuid());
select is(tap.reopen(1) #>> '{error,kind}', 'already_open', 'a reopen beside an open fast answers already_open');
select ok(tap.fast_lock(:b), 'the reopen holds the per-account lock');
select is(tap.reopen(1) #>> '{error,current,id}', 'e8000000-0000-4000-8000-0000000000f2', 'and names the open fast');

select * from finish();
rollback;
