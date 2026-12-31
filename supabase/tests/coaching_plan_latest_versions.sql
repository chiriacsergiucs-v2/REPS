-- coaching_plan_latest_versions (audit 2026-12-31), migration 20261231950400. Synthetic accounts only: c2 is trainer
-- T's client with one assignment, c3 has none.
begin;
\ir _helpers.psql
\ir _coaching_fixture.psql
select plan(8);

create function tap.plan_in(p_name text, p_reps int, p_id uuid default null, p_revision int default null)
returns jsonb language sql as $$
  select jsonb_strip_nulls(jsonb_build_object('planId', p_id, 'baseRevision', p_revision, 'name', p_name,
    'content', jsonb_build_object('exercises',
      jsonb_build_array(jsonb_build_object('name', 'Genuflexiuni', 'sets', 3, 'reps', p_reps)))));
$$;
create function tap.save(p_in jsonb) returns jsonb language sql as $$
  select tap.call('7e000000-0000-4000-8000-0000000000a1',
    format('select public.coaching_save_plan(gen_random_uuid(), %L::jsonb)', p_in));
$$;
create temp table p as select (tap.save(tap.plan_in('A', 5)) #>> '{value,id}')::uuid as a,
  (tap.save(tap.plan_in('B', 6)) #>> '{value,id}')::uuid as b;
select tap.save(tap.plan_in('A', 9, (select a from p), 1));
select tap.call(:t, format('select public.coaching_assign_plan(gen_random_uuid(), %L::uuid, %L::uuid, current_date)',
  (select b from p), :c2));

create function tap.latest(p_sub uuid) returns jsonb language sql as $$
  select tap.call(p_sub, $q$ select coalesce(jsonb_agg(jsonb_build_array(version,
    (content #>> '{exercises,0,reps}')::int) order by version), '[]') from public.coaching_plan_latest_versions $q$);
$$;

select is((select count(*)::int from public.coaching_plan_versions where plan_id = (select a from p)), 2,
  'precondition: plan A has two versions');
select is(tap.latest(:t), '[[1, 6], [2, 9]]'::jsonb, 'the trainer reads one latest row per plan');
select is(tap.latest(:c2), '[[1, 6]]'::jsonb, 'the client reads only the assigned plan');
select is(tap.latest(:c3), '[]'::jsonb, 'a client without an assignment reads nothing');
select is(tap.latest(:t2), '[]'::jsonb, 'a stranger reads nothing');
select is(tap.as_role('anon', null, 'select count(*) from public.coaching_plan_latest_versions')->>'sqlstate',
  '42501', 'anon is refused');
select ok((select reloptions @> array['security_invoker=true'] from pg_class
  where oid = 'public.coaching_plan_latest_versions'::regclass), 'the view runs with the invoker''s rights');
select ok(not has_table_privilege('anon', 'public.coaching_plan_latest_versions', 'select')
  and has_table_privilege('authenticated', 'public.coaching_plan_latest_versions', 'select'),
  'only the signed-in role is granted the read');

select * from finish();
rollback;
