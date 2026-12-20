-- Personal food code (Task 290, PT-542; PF-112 manual code; C-FO-60 food_save_personal_food with `code`,
-- private.gtin_problem; Task 289 validateCode; ADR-035, ADR-012): migration 20261231030200. A valid code is stored and
-- corrected by a replace; a second own live food with the same code is `duplicate`; another client may use it;
-- `not_digits`, `bad_length` and `bad_check_digit` match `validateCode` (Task 289) for the same vectors; rows saved
-- without a code keep a null code (T-204). T-203, T-204. Synthetic accounts only (FX-01, FX-02, FX-04): c3 of the
-- trainer fixture shares nutrition with trainer T, c2 does not. The codes are the GS1 specimen numbers.
begin;
\ir _helpers.psql
\ir _coaching_fixture.psql
select plan(61);

select tap.new_account('e2900000-0000-4000-8000-0000000000a1', 'code-owner@example.test');
select tap.new_account('e2900000-0000-4000-8000-0000000000a2', 'code-other@example.test');
\set a '''e2900000-0000-4000-8000-0000000000a1'''
\set b '''e2900000-0000-4000-8000-0000000000a2'''

create function tap.food_in(p_extra jsonb default '{}'::jsonb) returns jsonb language sql as $$
  select jsonb_build_object('name', 'Iaurt grecesc', 'basis', 'per_100_g', 'energyUnit', 'kcal', 'energyValue', '97',
    'entryZone', 'Europe/Bucharest') || p_extra;
$$;
create function tap.savef(p_sub uuid, p_op uuid, p_food jsonb) returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.food_save_personal_food(%L::uuid, %L::jsonb)', p_op, p_food));
$$;
create function tap.foods_of(p_client uuid) returns bigint language sql as $$
  select count(*) from public.food_personal_foods where client_id = p_client $$;
-- The error code the command answers for a code typed on a new food (a fresh operation id each time).
create function tap.cmd_code(p_code text) returns text language sql as $$
  select coalesce(tap.savef('e2900000-0000-4000-8000-0000000000a1'::uuid, gen_random_uuid(),
    tap.food_in(jsonb_build_object('code', p_code))) #>> '{error,code}', 'accepted') $$;
create function tap.state(p_sql text) returns text language plpgsql as $$
begin execute p_sql; return 'ok'; exception when others then return sqlstate; end $$;

-- The vectors of the TypeScript check, one line each: valid 8, 12, 13 and 14 digit codes.
select is(private.gtin_problem('73513537'), null, 'a valid 8 digit code (GTIN-8) passes');
select is(private.gtin_problem('036000291452'), null, 'a valid 12 digit code (UPC-A) passes');
select is(private.gtin_problem('4006381333931'), null, 'a valid 13 digit code (EAN-13) passes');
select is(private.gtin_problem('10012345678902'), null, 'a valid 14 digit code (GTIN-14) passes');
select is(private.gtin_problem('73513538'), 'bad_check_digit', 'a wrong check digit on 8 digits is bad_check_digit');
select is(private.gtin_problem('036000291453'), 'bad_check_digit', 'a wrong check digit on 12 digits is bad_check_digit');
select is(private.gtin_problem('4006381333932'), 'bad_check_digit', 'a wrong check digit on 13 digits is bad_check_digit');
select is(private.gtin_problem('10012345678903'), 'bad_check_digit', 'a wrong check digit on 14 digits is bad_check_digit');
select is(private.gtin_problem('7351353'), 'bad_length', 'seven digits are bad_length');
select is(private.gtin_problem('735135370'), 'bad_length', 'nine digits are bad_length');
select is(private.gtin_problem('123456789012345'), 'bad_length', 'fifteen digits are bad_length');
select is(private.gtin_problem(' 4006381333931'), 'not_digits', 'a leading space is not_digits, never trimmed');
select is(private.gtin_problem('4006381333931 '), 'not_digits', 'a trailing space is not_digits');
select is(private.gtin_problem('+4006381333931'), 'not_digits', 'a sign is not_digits');
select is(private.gtin_problem('400638133393A'), 'not_digits', 'a letter is not_digits');
select is(private.gtin_problem(''), 'not_digits', 'an empty text is not_digits');
select is(private.gtin_problem('٤٠٠٦٣٨١٣٣٣٩٣١'), 'not_digits', 'digits of another script are not_digits (ASCII only)');
select is(private.gtin_problem('73-513-537'), 'not_digits', 'separators are not_digits (checked before the length)');

-- Authorization first (T-020).
select is(tap.as_role('anon', null, $$ select public.food_save_personal_food(gen_random_uuid(), '{"code": "73513537"}'::jsonb) $$)
          ->> 'sqlstate', '42501', 'T-020 an anonymous save is refused');
select is(tap.savef(null, 'e2900000-0000-4000-8000-000000000001', tap.food_in('{"code": "73513537"}')) #>> '{error,kind}', 'unauthenticated',
  'T-020 a save without a signed-in actor is refused');

-- A valid code is stored.
create temp table f1 as select tap.savef(:a, 'e2900000-0000-4000-8000-000000000010', tap.food_in('{"code": "4006381333931"}')) as r;
select is((select r #>> '{value,code}' from f1), '4006381333931', 'C-FO-60 the answer carries the stored code');
select is((select code from public.food_personal_foods where client_id = :a), '4006381333931', 'C-FO-60 the row stores the code as typed');
select is(tap.savef(:a, 'e2900000-0000-4000-8000-000000000010', tap.food_in('{"code": "4006381333931"}')), (select r from f1),
  'T-020 the same operation id answers the first result');
select is(tap.foods_of('e2900000-0000-4000-8000-0000000000a1'), 1::bigint, 'T-020 the retry stored no second food');
select is(tap.savef(:a, 'e2900000-0000-4000-8000-000000000010', tap.food_in('{"code": "73513537"}')) #>> '{error,kind}', 'operation_conflict',
  'T-020 the same id with another code is operation_conflict');

-- Duplicate among the caller's live foods.
select is(tap.savef(:a, 'e2900000-0000-4000-8000-000000000011', tap.food_in('{"code": "4006381333931", "name": "Alt iaurt"}')) #> '{error}',
  '{"kind": "invalid", "field": "code", "code": "duplicate"}'::jsonb, 'C-FO-60 a second own food with the same code is duplicate');
select is(tap.foods_of('e2900000-0000-4000-8000-0000000000a1'), 1::bigint, 'C-FO-60 the duplicate stored nothing');
select is(tap.savef(:b, 'e2900000-0000-4000-8000-000000000012', tap.food_in('{"code": "4006381333931"}')) #>> '{ok}', 'true',
  'C-FO-60 another client may use the same code');
select is(tap.foods_of('e2900000-0000-4000-8000-0000000000a2'), 1::bigint, 'another client holds her own food with that code');

-- Replace: correct the code, keep it, clear it, or collide with another food.
select is(tap.savef(:a, 'e2900000-0000-4000-8000-000000000020', tap.food_in(jsonb_build_object('foodId', (select r #>> '{value,id}' from f1),
  'baseRevision', 1, 'code', '036000291452'))) #> '{value}' ->> 'code', '036000291452', 'C-FO-60 a replace corrects the code');
select is((select jsonb_build_array(code, revision) from public.food_personal_foods where client_id = :a), '["036000291452", 2]'::jsonb,
  'C-FO-60 the replaced row holds the new code at revision 2');
select is(tap.savef(:a, 'e2900000-0000-4000-8000-000000000021', tap.food_in(jsonb_build_object('foodId', (select r #>> '{value,id}' from f1),
  'baseRevision', 2, 'code', '036000291452'))) #>> '{value,revision}', '3', 'C-FO-60 a replace may keep the food''s own code');
create temp table f2 as select tap.savef(:a, 'e2900000-0000-4000-8000-000000000022', tap.food_in('{"code": "73513537", "name": "Al doilea"}')) as r;
select is((select r #>> '{ok}' from f2), 'true', 'a second own food with another code is saved');
select is(tap.savef(:a, 'e2900000-0000-4000-8000-000000000023', tap.food_in(jsonb_build_object('foodId', (select r #>> '{value,id}' from f2),
  'baseRevision', 1, 'code', '036000291452'))) #> '{error}', '{"kind": "invalid", "field": "code", "code": "duplicate"}'::jsonb,
  'C-FO-60 a replace onto another own food''s code is duplicate');
select is((select code from public.food_personal_foods where id = (select (r #>> '{value,id}')::uuid from f2)), '73513537',
  'C-FO-60 the refused replace changed nothing');
select is(tap.savef(:a, 'e2900000-0000-4000-8000-000000000024', tap.food_in(jsonb_build_object('foodId', (select r #>> '{value,id}' from f2),
  'baseRevision', 1))) #>> '{value,code}', null, 'C-FO-60 a replace with no code clears it (the food is replaced whole)');
select is((select code from public.food_personal_foods where id = (select (r #>> '{value,id}')::uuid from f2)), null,
  'C-FO-60 the cleared row holds a null code');
select is(tap.savef(:a, 'e2900000-0000-4000-8000-000000000025', tap.food_in('{"code": null, "name": "Fara cod"}')) #>> '{value,code}', null,
  'C-FO-60 an explicit null code is stored as null');

-- A deleted food frees its code (the unique index holds live rows only).
update public.food_personal_foods set deleted_at = now() where id = (select (r #>> '{value,id}')::uuid from f1);
select is(tap.savef(:a, 'e2900000-0000-4000-8000-000000000026', tap.food_in('{"code": "036000291452", "name": "Dupa stergere"}')) #>> '{ok}', 'true',
  'C-FO-60 the code of a soft-deleted food can be used again');

-- Refusals through the command match the SQL check and the TypeScript check for the same vectors; nothing is stored.
select is(tap.cmd_code('036000291452'), 'duplicate', 'precondition: a valid code that this client already holds answers duplicate, not a format error');
select is(tap.cmd_code('73513538'), 'bad_check_digit', 'C-FO-60 bad_check_digit through the command');
select is(tap.cmd_code('7351353'), 'bad_length', 'C-FO-60 bad_length through the command');
select is(tap.cmd_code(' 4006381333931'), 'not_digits', 'C-FO-60 not_digits through the command, no trimming');
select is(tap.cmd_code(''), 'not_digits', 'C-FO-60 an empty code is not_digits, not null');
select is(tap.savef(:a, 'e2900000-0000-4000-8000-000000000030', tap.food_in('{"code": "400638133393A"}')) #> '{error}',
  '{"kind": "invalid", "field": "code", "code": "not_digits"}'::jsonb, 'C-FO-60 the error names the field code and the problem');
select ok((select bool_and(tap.cmd_code(v) = private.gtin_problem(v)) from unnest(array['73513538', '036000291453', '4006381333932',
    '10012345678903', '7351353', '735135370', '123456789012345', ' 4006381333931', '+4006381333931', '400638133393A', '']) v),
  'every refused vector gets the same code from the command and from private.gtin_problem');
select is(tap.foods_of('e2900000-0000-4000-8000-0000000000a1'), 4::bigint, 'the refusals stored nothing (four foods: the deleted one and three live)');

-- T-204: foods saved without a code keep a null code and read as before.
select is((tap.savef(:a, 'e2900000-0000-4000-8000-000000000040', tap.food_in('{"name": "Fara cod 2"}')) #> '{value}') - 'id' - 'clientId' - 'createdAt' - 'entryDate',
  '{"name": "Fara cod 2", "basis": "per_100_g", "energyUnit": "kcal", "energyValue": "97", "proteinPerBasis": null, "fatPerBasis": null,
    "carbohydratePerBasis": null, "code": null, "updatedAt": null, "revision": 1}'::jsonb,
  'T-204 a payload without code saves as before, with a null code');
select is(tap.state($$ insert into public.food_personal_foods (client_id, name, basis, energy_unit, energy_value, entry_zone, entry_date, created_operation_id)
  values ('e2900000-0000-4000-8000-0000000000a2', 'Vechi', 'per_100_g', 'kcal', 50, 'Europe/Bucharest', '2026-12-01', gen_random_uuid()) $$), 'ok',
  'T-204 a row written without the column (as before the migration) is accepted and has a null code');
select is((select code from public.food_personal_foods where name = 'Vechi'), null, 'T-204 such a row reads a null code');
select is(tap.state($$ insert into public.food_personal_foods (client_id, name, basis, energy_unit, energy_value, entry_zone, entry_date, created_operation_id)
  values ('e2900000-0000-4000-8000-0000000000a2', 'Vechi 2', 'per_100_g', 'kcal', 50, 'Europe/Bucharest', '2026-12-01', gen_random_uuid()) $$), 'ok',
  'T-204 several rows with a null code coexist (null codes are not unique)');

-- The database itself: the partial unique index.
select is(tap.state($$ insert into public.food_personal_foods (client_id, name, basis, energy_unit, energy_value, entry_zone, entry_date, code, created_operation_id)
  values ('e2900000-0000-4000-8000-0000000000a2', 'Direct', 'per_100_g', 'kcal', 50, 'Europe/Bucharest', '2026-12-01', '4006381333931', gen_random_uuid()) $$), '23505',
  'the database refuses a second live row with the same client and code');
select ok(exists (select 1 from pg_indexes where indexname = 'food_personal_foods_client_code' and indexdef like '%UNIQUE%(client_id, code)%'
  and indexdef like '%code IS NOT NULL%' and indexdef like '%deleted_at IS NULL%'), 'the unique index is partial: client and code, live rows with a code');

-- Reads are unchanged (ADR-035): the owner, and a trainer through the nutrition grant only.
select is(tap.savef(:c3, 'e2900000-0000-4000-8000-000000000050', tap.food_in('{"code": "73513537"}')) #>> '{value,code}', '73513537',
  'control: a client who shares nutrition saves a food with a code');
select is(tap.savef(:c2, 'e2900000-0000-4000-8000-000000000051', tap.food_in('{"code": "73513537"}')) #>> '{ok}', 'true',
  'control: a client who does not share nutrition saves a food with the same code');
select is(tap.call(:t, $$ select to_jsonb(code) from public.food_personal_foods where client_id = '7e000000-0000-4000-8000-0000000000c3' $$),
  '"73513537"'::jsonb, 'the trainer with a nutrition grant reads the code, as it reads the food');
select is(tap.call(:t, $$ select to_jsonb(count(*)) from public.food_personal_foods where client_id = '7e000000-0000-4000-8000-0000000000c2' $$),
  '0'::jsonb, 'a trainer without a grant reads no food and no code');
select is(tap.call(:b, 'select to_jsonb(count(*)) from public.food_personal_foods where code is not null and client_id <> auth.uid()'), '0'::jsonb,
  'another client reads no code of the owner');

-- T-203, T-204: the command keeps its signature and its rights; the helper is private.
select ok(has_function_privilege('authenticated', 'public.food_save_personal_food(uuid,jsonb)', 'execute')
      and not has_function_privilege('anon', 'public.food_save_personal_food(uuid,jsonb)', 'execute'),
  'T-203 the command keeps its signature and is executable by authenticated only');
select ok(not exists (select 1 from unnest(array['anon', 'authenticated']) r where has_function_privilege(r, 'private.gtin_problem(text)', 'execute')),
  'API roles cannot execute private.gtin_problem');
select ok(exists (select 1 from pg_proc p where p.oid = 'private.gtin_problem(text)'::regprocedure and p.provolatile = 'i'
    and 'search_path=""' = any (coalesce(p.proconfig, '{}'))), 'T-186 private.gtin_problem is immutable with a fixed search path');

select * from finish();
rollback;
