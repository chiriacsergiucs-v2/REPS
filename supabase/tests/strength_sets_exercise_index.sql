-- Audit P6-03 (migration 20261231126100): the trainer-read policy strength_exercises_via_readable_set probes
-- strength_sets by exercise_id alone, so an index must lead with that column and serve the probe. Synthetic rows (FX-01),
-- analysed and rolled back with the transaction.
begin;
\ir _helpers.psql
select plan(3);

select tap.new_account('6a030000-0000-4000-8000-000000000001', 'p603@example.test');
insert into public.strength_exercises (id, client_id, name, name_key)
select ('6a030000-0000-4000-8000-' || lpad((100 + g)::text, 12, '0'))::uuid, '6a030000-0000-4000-8000-000000000001',
       'Exercitiu ' || g, 'exercitiu ' || g
from generate_series(1, 100) g;
insert into public.strength_sessions (id, client_id, session_date, entry_zone, source, created_operation_id)
values ('6a030000-0000-4000-8000-000000000002', '6a030000-0000-4000-8000-000000000001', date '2026-10-01',
        'Europe/Bucharest', 'logged', gen_random_uuid());
insert into public.strength_sets (id, session_id, client_id, exercise_id, position, load_value, load_unit, reps)
select gen_random_uuid(), '6a030000-0000-4000-8000-000000000002', '6a030000-0000-4000-8000-000000000001',
       ('6a030000-0000-4000-8000-' || lpad((100 + g)::text, 12, '0'))::uuid, (g - 1) * 100 + n, 40, 'kg', 8
from generate_series(1, 100) g cross join generate_series(1, 100) n;
analyze public.strength_sets;

select is((select a.attname::text from pg_index i
            join pg_attribute a on a.attrelid = i.indrelid and a.attnum = i.indkey[0]
           where i.indexrelid = to_regclass('public.strength_sets_exercise')
             and i.indrelid = 'public.strength_sets'::regclass),
  'exercise_id', 'P6-03 strength_sets_exercise is an index of strength_sets led by exercise_id');
select ok((select i.indisvalid and i.indpred is null from pg_index i
            where i.indexrelid = to_regclass('public.strength_sets_exercise')),
  'P6-03 it is valid and not partial');

create function tap.p603_plan() returns jsonb language plpgsql as $$
declare v jsonb;
begin
  execute $q$ explain (format json) select 1 from public.strength_sets
              where exercise_id = '6a030000-0000-4000-8000-000000000101' $q$ into v;
  return v;
end $$;
select ok(jsonb_path_exists(tap.p603_plan(), '$.**."Index Name" ? (@ == "strength_sets_exercise")'),
  'P6-03 the probe by exercise_id alone uses it');

select * from finish();
rollback;
