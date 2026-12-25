-- Strength exercise library (WP-040; F-007): T-031, T-032 and the server half of T-030 and T-033 (C-ST-02, C-ST-03;
-- D-309, D-416, D-431, BR-019). Owner-only reads (the trainer read through a readable set is WP-059). Synthetic accounts
-- only (FX-01).
begin;
\ir _helpers.psql
select plan(25);

select tap.new_account('5a000000-0000-4000-8000-000000000001', 'sc@example.test');
select tap.new_account('5a000000-0000-4000-8000-000000000002', 'sc2@example.test');

create function tap.st(p_sub uuid, p_sql text) returns jsonb language sql as $$
  select tap.as_role('authenticated', p_sub, p_sql)->'value';
$$;
create function tap.create_ex(p_sub uuid, p_op uuid, p_name text) returns jsonb language sql as $$
  select tap.st(p_sub, format('select public.strength_create_exercise(%L::uuid, %L::text)', p_op, p_name));
$$;
create function tap.rename_ex(p_sub uuid, p_op uuid, p_id uuid, p_base int, p_name text) returns jsonb language sql as $$
  select tap.st(p_sub, format('select public.strength_rename_exercise(%L::uuid, %L::uuid, %L::int, %L::text)',
    p_op, p_id, p_base, p_name));
$$;

\set c  '''5a000000-0000-4000-8000-000000000001'''
\set c2 '''5a000000-0000-4000-8000-000000000002'''

-- T-030 / AC-F007-01: a new account has an empty library (D-309) and creating "Barbell row" gives a new id.
select is(tap.st(:c, 'select count(*)::int from public.strength_exercises'), '0'::jsonb,
  'T-030 D-309 a new account starts with an empty exercise library (no seed, OPEN-315)');
select is(tap.create_ex(:c, '5a0e0000-0000-4000-8000-000000000001', 'Barbell row')#>>'{value,created}', 'true',
  'T-030 AC-F007-01 createExercise creates "Barbell row" with created = true');
create temp table ex as
  select (tap.create_ex(:c, '5a0e0000-0000-4000-8000-000000000001', 'Barbell row')#>>'{value,exercise,id}')::uuid as id;
select is((select count(*)::int from public.strength_exercises where client_id = :c), 1,
  'T-030 BR-019 an exact retry of createExercise returns the same exercise and stores no second row');

-- T-031 / AC-F007-02: case-insensitive, trimmed duplicates return the existing exercise.
select is(tap.create_ex(:c, '5a0e0000-0000-4000-8000-000000000002', ' barbell ROW ')#>>'{value,created}', 'false',
  'T-031 AC-F007-02 " barbell ROW " answers created = false');
select is((tap.create_ex(:c, '5a0e0000-0000-4000-8000-000000000003', 'BARBELL ROW')#>>'{value,exercise,id}')::uuid,
  (select id from ex), 'T-031 the existing exercise is offered instead of a duplicate');
select is((select count(*)::int from public.strength_exercises where client_id = :c), 1,
  'T-031 no duplicate row was created');
select throws_ok($$ insert into public.strength_exercises (client_id, name, name_key)
                    values ('5a000000-0000-4000-8000-000000000001', 'x', 'barbell row') $$, '23505', null,
  'T-031 the server unique constraint on (client_id, name_key) holds');
select is(tap.create_ex(:c2, '5a0e0000-0000-4000-8000-000000000004', 'Barbell row')#>>'{value,created}', 'true',
  'T-031 another client creates its own "Barbell row" (the key is unique per client)');
select is(tap.create_ex(:c, '5a0e0000-0000-4000-8000-000000000005', ' Ștangă Ă ')#>>'{value,exercise,name}', 'Ștangă Ă',
  'T-031 D-416 the stored name is trimmed and NFC');
select is((select name_key from public.strength_exercises where client_id = :c and name = 'Ștangă Ă'), 'ștangă ă',
  'T-031 D-416 the name key lower-cases Romanian letters (parity vector with normalizeExerciseName)');

-- T-033 server half: an empty name after trimming is invalid and stores nothing.
select is(tap.create_ex(:c, '5a0e0000-0000-4000-8000-000000000006', '   ')#>>'{error,field}', 'name',
  'T-033 F-007 E1 an empty name after trimming is invalid');
select is((select count(*)::int from public.strength_exercises where client_id = :c), 2,
  'T-033 the refused create stored nothing');

-- G-122: the server trims the white space the device trims (ECMAScript trim: tab, line breaks, NBSP, Unicode spaces).
select is(private.strength_name_key(E'\t Squat\u00a0\u3000\ufeff\n'), 'squat',
  'G-122 the name key trims tab, NBSP, ideographic space, BOM and line breaks (parity vector with normalizeExerciseName)');
select is(tap.create_ex(:c, '5a0e0000-0000-4000-8000-000000000020', E'\t\u00a0')#>>'{error,field}', 'name',
  'G-122 a name of white space only is invalid whatever the white space');
-- G-122: case folding matches String.prototype.toLowerCase for U+0130 (i + U+0307), U+1E9E (ß) and a final sigma.
select is(private.strength_name_key(E'\u0130stanbul \u1E9E \u0391\u03A3'), E'i\u0307stanbul \u00DF \u03B1\u03C2',
  'G-122 the name key lowercases U+0130, U+1E9E and a final sigma as the device does (parity vector with normalizeExerciseName)');

-- T-032 / AC-F007-03: rename keeps the id; a stale base and a missing base are refused; a taken name is refused.
select is(tap.rename_ex(:c, '5a0e0000-0000-4000-8000-000000000007', (select id from ex), 1, 'Ramat cu haltera')
          #>>'{value,name}', 'Ramat cu haltera', 'T-032 AC-F007-03 rename returns the new name');
select is((select id from public.strength_exercises where client_id = :c and name = 'Ramat cu haltera'),
  (select id from ex), 'T-032 the renamed exercise keeps its id, so history follows it');
select is(tap.rename_ex(:c, '5a0e0000-0000-4000-8000-000000000008', (select id from ex), 1, 'Other')
          #>>'{error,kind}', 'stale_revision', 'T-032 BR-020 a rename on an old revision answers stale_revision');
select is(tap.rename_ex(:c, '5a0e0000-0000-4000-8000-000000000009', (select id from ex), null, 'Other')
          #>>'{error,field}', 'baseRevision', 'T-032 D-431 a rename without a base revision is invalid');
select is(tap.rename_ex(:c, '5a0e0000-0000-4000-8000-00000000000a', (select id from ex), 2, 'ștangă ă')
          #>>'{error,code}', 'name_taken', 'T-032 a name equal to another exercise is refused (name_taken)');
select is(tap.rename_ex(:c2, '5a0e0000-0000-4000-8000-00000000000b', (select id from ex), 2, 'Mine')
          #>>'{error,kind}', 'not_found', 'T-032 another client cannot rename the exercise (not_found)');

-- Owner-only reads (BR-046): the other client sees only its own library; anon reads nothing.
select is(tap.st(:c2, 'select count(*)::int from public.strength_exercises'), '1'::jsonb,
  'T-031 a client reads only its own exercises');
select is(tap.create_ex(null, '5a0e0000-0000-4000-8000-00000000000c', 'X')#>>'{error,kind}', 'unauthenticated',
  'T-030 a create without a signed-in actor is refused');

-- A name taken between the command's read and its write, simulated by a trigger that writes first.
create function tap.take_name() returns trigger language plpgsql as $$
begin
  if pg_trigger_depth() = 1 then
    insert into public.strength_exercises (client_id, name, name_key) values (new.client_id, new.name, new.name_key);
  end if;
  return new;
end $$;
create trigger take_name before insert or update on public.strength_exercises
  for each row execute function tap.take_name();
select is(tap.create_ex(:c, '5a0e0000-0000-4000-8000-000000000030', 'Race')#>>'{value,created}', 'false',
  'T-031 a create that loses a name race answers the existing exercise');
select is(tap.rename_ex(:c, '5a0e0000-0000-4000-8000-000000000031',
    (select id from public.strength_exercises where client_id = :c and name = 'Race'), 1, 'Race two')#>>'{error,code}',
  'name_taken', 'T-032 a rename that loses a name race answers name_taken');

select * from finish();
rollback;
