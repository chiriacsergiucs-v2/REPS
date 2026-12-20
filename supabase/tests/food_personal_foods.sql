-- Personal foods (Task 139, PT-200; PF-004; F-099; C-FO-60 food_save_personal_food), migration 20261231030100.
-- The owner reads her own rows; anon is refused; direct insert, update and delete are denied. A trainer reads a client's
-- current, non-deleted rows only through the nutrition grant (ADR-035): no grant, a revoked grant and a soft-deleted row
-- read nothing, a grant reads. One operation id stores one row, a changed payload under the same id is
-- `operation_conflict`; a stale `baseRevision` is `stale_revision`; no basis, a bad unit, a negative value and an
-- unknown zone are typed `invalid` and store nothing (QG-15). Synthetic accounts only (FX-02, FX-04): C3 shares
-- nutrition with trainer T, C2 does not, C4 shares both. A log-marker value sits in a food name (T-181).
begin;
\ir _helpers.psql
\ir _coaching_fixture.psql
select plan(46);

create function tap.save_food(p_sub uuid, p_op uuid, p_food jsonb) returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.food_save_personal_food(%L::uuid, %L::jsonb)', p_op, p_food));
$$;
-- A valid food: Greek yogurt per 100 g, with macros.
create function tap.food_in(p_extra jsonb default '{}'::jsonb) returns jsonb language sql as $$
  select jsonb_build_object('name', tap.marker(139), 'basis', 'per_100_g', 'energyUnit', 'kcal', 'energyValue', '97',
    'proteinPerBasis', '9', 'fatPerBasis', '5', 'carbohydratePerBasis', '4', 'entryZone', 'Europe/Bucharest') || p_extra;
$$;
create function tap.foods_of(p_client uuid) returns bigint language sql as $$
  select count(*) from public.food_personal_foods where client_id = p_client $$;
create function tap.revoke_nutrition(p_client uuid, p_rel uuid) returns jsonb language sql as $$
  select tap.call(p_client, format(
    'select public.consent_change_grant(gen_random_uuid(), %L::uuid, ''nutrition'', ''not_shared'', 1)', p_rel));
$$;
create function tap.rows_seen(p_sub uuid, p_client uuid) returns jsonb language sql as $$
  select tap.call(p_sub, format('select count(*) from public.food_personal_foods where client_id = %L::uuid', p_client));
$$;

-- Authorization first.
select is(tap.as_role('anon', null, $$ select public.food_save_personal_food(gen_random_uuid(), '{}'::jsonb) $$)->>'sqlstate',
  '42501', 'T-020 an anonymous save is refused');
select is(tap.as_role('anon', null, 'select count(*) from public.food_personal_foods')->>'sqlstate', '42501',
  'T-020 anon reads no personal food');
select is(tap.save_food(null, '7e139000-0000-4000-8000-000000000001', tap.food_in()) #>> '{error,kind}', 'unauthenticated',
  'C-FO-60 a save without a signed-in actor is refused');

-- Create: values as canonical text, the date in the given zone (ADR-035 decision 5).
create temp table f3 as select tap.save_food(:c3, '7e139000-0000-4000-8000-000000000010', tap.food_in()) as r;
select is((select r #>> '{ok}' from f3), 'true', 'C-FO-60 a personal food is created');
select is((select (r #> '{value}') - 'id' - 'clientId' - 'createdAt' - 'name' from f3),
  jsonb_build_object('basis', 'per_100_g', 'energyUnit', 'kcal', 'energyValue', '97', 'proteinPerBasis', '9',
    'fatPerBasis', '5', 'carbohydratePerBasis', '4', 'entryDate', (now() at time zone 'Europe/Bucharest')::date,
    'updatedAt', null, 'revision', 1, 'code', null),
  'C-FO-60 the answer holds the values as text, revision 1 and the civil date in the given zone');
select is((select r #>> '{value,clientId}' from f3), '7e000000-0000-4000-8000-0000000000c3', 'C-FO-60 the actor is the session account');
select is(tap.foods_of('7e000000-0000-4000-8000-0000000000c3'), 1::bigint, 'C-FO-60 one row is stored');

-- Replay and conflict.
select is(tap.save_food(:c3, '7e139000-0000-4000-8000-000000000010', tap.food_in()), (select r from f3),
  'T-023 BR-019 a retry with the same operation id answers the first result');
select is(tap.foods_of('7e000000-0000-4000-8000-0000000000c3'), 1::bigint, 'T-023 the retry stored one row');
select is(tap.save_food(:c3, '7e139000-0000-4000-8000-000000000010', tap.food_in('{"energyValue": "98"}')) #>> '{error,kind}',
  'operation_conflict', 'T-026 the same id with a changed payload is operation_conflict');
select is(tap.foods_of('7e000000-0000-4000-8000-0000000000c3'), 1::bigint, 'T-026 the conflict stored nothing');

-- Replace with the base revision; stale; not_found.
select is(tap.save_food(:c3, '7e139000-0000-4000-8000-000000000011', tap.food_in(jsonb_build_object('foodId', (select r #>> '{value,id}' from f3),
  'baseRevision', 1, 'energyValue', '99'))) #> '{value}' ->> 'energyValue', '99', 'C-FO-60 a replace with the current base changes the value');
select is((select revision from public.food_personal_foods where id = (select (r #>> '{value,id}')::uuid from f3)), 2,
  'C-FO-60 the replace adds one revision');
select is(tap.save_food(:c3, '7e139000-0000-4000-8000-000000000012', tap.food_in(jsonb_build_object('foodId', (select r #>> '{value,id}' from f3),
  'baseRevision', 1, 'energyValue', '90'))) #> '{error,currentRevision}', '2', 'T-025 a stale base answers the current revision');
select is(tap.save_food(:c3, '7e139000-0000-4000-8000-000000000013', tap.food_in(jsonb_build_object('foodId', (select r #>> '{value,id}' from f3),
  'baseRevision', 1, 'energyValue', '90'))) #>> '{error,current,energyValue}', '99', 'T-025 the stale answer carries the current value');
select is((select energy_value from public.food_personal_foods where id = (select (r #>> '{value,id}')::uuid from f3)), 99::numeric,
  'T-025 the stale save changed nothing');
select is(tap.save_food(:c3, '7e139000-0000-4000-8000-000000000014', tap.food_in(jsonb_build_object('foodId', (select r #>> '{value,id}' from f3))))
  #> '{error}', '{"kind": "invalid", "field": "baseRevision", "code": "required"}'::jsonb, 'C-FO-60 a replace without a base revision is invalid');
select is(tap.save_food(:c4, '7e139000-0000-4000-8000-000000000015', tap.food_in(jsonb_build_object('foodId', (select r #>> '{value,id}' from f3),
  'baseRevision', 2))) #> '{error}', '{"kind": "not_found"}'::jsonb, 'T-187 another account''s food is not_found');
select is(tap.save_food(:c3, '7e139000-0000-4000-8000-000000000016', tap.food_in(jsonb_build_object('foodId', gen_random_uuid(),
  'baseRevision', 1))) #> '{error}', '{"kind": "not_found"}'::jsonb, 'T-187 a missing food is not_found, as another account''s');

-- Typed refusals store nothing.
select is(tap.save_food(:c3, '7e139000-0000-4000-8000-000000000020', tap.food_in('{"name": "   "}')) #> '{error}',
  '{"kind": "invalid", "field": "name", "code": "required"}'::jsonb, 'T-057 a blank name is invalid');
select is(tap.save_food(:c3, '7e139000-0000-4000-8000-000000000021', tap.food_in('{"basis": null}')) #> '{error}',
  '{"kind": "invalid", "field": "basis", "code": "required"}'::jsonb, 'T-057 BR-002 no basis is invalid');
select is(tap.save_food(:c3, '7e139000-0000-4000-8000-000000000022', tap.food_in('{"basis": "per_serving"}')) #>> '{error,field}', 'basis',
  'T-057 BR-004 a basis other than mass or volume is invalid');
select is(tap.save_food(:c3, '7e139000-0000-4000-8000-000000000023', tap.food_in('{"energyUnit": "btu"}')) #> '{error}',
  '{"kind": "invalid", "field": "energyUnit", "code": "required"}'::jsonb, 'T-057 a bad unit is invalid');
select is(tap.save_food(:c3, '7e139000-0000-4000-8000-000000000024', tap.food_in('{"energyValue": "-5"}')) #> '{error}',
  '{"kind": "invalid", "field": "energyValue", "code": "required_non_negative"}'::jsonb, 'T-057 a negative energy value is invalid');
select is(tap.save_food(:c3, '7e139000-0000-4000-8000-000000000025', tap.food_in('{"proteinPerBasis": "-1"}')) #> '{error}',
  '{"kind": "invalid", "field": "proteinPerBasis", "code": "non_negative"}'::jsonb, 'T-057 a negative macro is invalid with its field');
select is(tap.save_food(:c3, '7e139000-0000-4000-8000-000000000026', tap.food_in('{"entryZone": "Nowhere/Land"}')) #> '{error}',
  '{"kind": "invalid", "field": "entryZone", "code": "unknown_zone"}'::jsonb, 'C-FO-60 an unknown zone is invalid');
select is(tap.foods_of('7e000000-0000-4000-8000-0000000000c3'), 1::bigint, 'C-FO-60 QG-15 the refusals stored nothing');

-- Reads: the owner sees her row; another account and an unrelated trainer see none; direct writes are denied.
select is(tap.rows_seen(:c3, :c3), '1', 'the owner reads her own row');
select is(tap.rows_seen(:c4, :c3), '0', 'T-010 another account reads none of the owner''s rows');
select is(tap.rows_seen(:t2, :c3), '0', 'T-010 a trainer with no relationship reads none');
select is(tap.as_role('authenticated', '7e000000-0000-4000-8000-0000000000c3', format($$ insert into public.food_personal_foods
  (client_id, name, basis, energy_unit, energy_value, entry_zone, entry_date, created_operation_id) values
  (%L, 'x', 'per_100_g', 'kcal', 1, 'Europe/Bucharest', current_date, gen_random_uuid()) $$, '7e000000-0000-4000-8000-0000000000c3'))
  ->>'sqlstate', '42501', 'T-018 a direct insert is denied to the owner');
select is(tap.as_role('authenticated', '7e000000-0000-4000-8000-0000000000c3', $$ update public.food_personal_foods set name = 'x' $$)
  ->>'sqlstate', '42501', 'T-018 a direct update is denied to the owner');
select is(tap.as_role('authenticated', '7e000000-0000-4000-8000-0000000000c3', $$ delete from public.food_personal_foods $$)
  ->>'sqlstate', '42501', 'T-018 a direct delete is denied to the owner');

-- Trainer reads (ADR-035): no grant, grant, revoked grant, soft-deleted row.
select tap.save_food(:c2, '7e139000-0000-4000-8000-000000000030', tap.food_in());
select is(tap.rows_seen(:t, :c2), '0', 'T-010 ADR-035 a trainer without the nutrition grant reads nothing (C2 shares workouts only)');
select is(tap.rows_seen(:t, :c1), '0', 'T-010 a pending invitation reads nothing');
select is(tap.rows_seen(:t, :c3), '1', 'T-010 ADR-035 a trainer with the nutrition grant reads the client''s current row');
select is(tap.call(:t, format($q$ select to_jsonb(f) ->> 'name' from public.food_personal_foods f where client_id = %L::uuid $q$, :c3)),
  to_jsonb(tap.marker(139)), 'T-010 the granted trainer reads the same food');
select is(tap.as_role('authenticated', '7e000000-0000-4000-8000-0000000000a1', $$ update public.food_personal_foods set name = 'x' $$)
  ->>'sqlstate', '42501', 'T-014 BR-046 a trainer cannot write a client''s food');
select is(tap.save_food(:t, '7e139000-0000-4000-8000-000000000031', tap.food_in()) #>> '{value,clientId}', '7e000000-0000-4000-8000-0000000000a1',
  'T-014 a trainer''s save lands on the trainer''s own row, never a client''s');
select is(tap.foods_of('7e000000-0000-4000-8000-0000000000c3'), 1::bigint, 'T-014 the client''s rows are unchanged by the trainer');
select tap.revoke_nutrition(:c3, :r3);
select is(tap.rows_seen(:t, :c3), '0', 'T-013 BR-024 after revocation the next read returns nothing');
select is(tap.rows_seen(:c3, :c3), '1', 'T-013 the owner still reads her row after revocation');

-- A soft-deleted row is hidden from the granted trainer and stays visible to the owner.
select tap.save_food(:c4, '7e139000-0000-4000-8000-000000000032', tap.food_in());
select is(tap.rows_seen(:t, :c4), '1', 'ADR-035 the granted trainer reads C4''s current row');
update public.food_personal_foods set deleted_at = now() where client_id = '7e000000-0000-4000-8000-0000000000c4';
select is(tap.rows_seen(:t, :c4), '0', 'ADR-035 a soft-deleted row is invisible to the trainer');
select is(tap.rows_seen(:c4, :c4), '1', 'ADR-035 the owner still reads her soft-deleted row');

-- T-199: an index led by the owning client column.
select is_empty($$
  select 1 where not exists (select 1 from pg_index i join pg_class c on c.oid = i.indrelid
                    join pg_attribute a on a.attrelid = c.oid and a.attnum = i.indkey[0]
                    where c.relnamespace = 'public'::regnamespace and c.relname = 'food_personal_foods' and a.attname = 'client_id') $$,
  'T-199 food_personal_foods has an index led by client_id');

select * from finish();
rollback;
