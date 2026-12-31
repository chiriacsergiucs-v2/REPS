-- coaching_move_assignment (Task 1044; F-074 Move one assigned workout), migration 20261231950300. Synthetic accounts
-- only: c2..c4 are trainer T's clients. Dates are relative to current_date, which the command compares with.
begin;
\ir _helpers.psql
\ir _coaching_fixture.psql
select plan(19);

create temp table p as select (tap.call(:t, format('select public.coaching_save_plan(gen_random_uuid(), %L::jsonb)',
  '{"name":"Plan A","content":{"exercises":[{"name":"Genuflexiuni","sets":3,"reps":8}]}}')) #>> '{value,id}')::uuid as id;
create function tap.assign(p_client uuid, p_due date) returns uuid language sql as $$
  select (tap.call('7e000000-0000-4000-8000-0000000000a1', format(
    'select public.coaching_assign_plan(gen_random_uuid(), %L::uuid, %L::uuid, %L::date)',
    (select id from p), p_client, p_due)) #>> '{value,id}')::uuid;
$$;
create temp table a as select tap.assign(:c2, current_date + 2) as upcoming, tap.assign(:c2, current_date - 1) as past,
  tap.assign(:c2, current_date) as today, tap.assign(:c3, current_date + 2) as same;
create temp table before as select * from public.coaching_plan_assignments where id = (select upcoming from a);

create function tap.move(p_sub uuid, p_op uuid, p_id uuid, p_due text) returns jsonb language sql as $$
  select tap.call(p_sub, format('select public.coaching_move_assignment(%L::uuid, %L::uuid, %L::date)',
    p_op, p_id, p_due));
$$;
create function tap.d(p_days int) returns text language sql as $$ select (current_date + p_days)::text $$;

select is(tap.as_role('anon', null, format('select public.coaching_move_assignment(gen_random_uuid(), %L, %L)',
  (select upcoming from a), tap.d(9)))->>'sqlstate', '42501', 'anon cannot move');
select is(tap.move(null, gen_random_uuid(), (select upcoming from a), tap.d(9)) #>> '{error,kind}',
  'unauthenticated', 'a move needs an actor');
select is(tap.move(:c2, null, (select upcoming from a), tap.d(9)) #>> '{error,field}', 'operationId',
  'a move needs an operation id');
select is(tap.move(:t, gen_random_uuid(), (select upcoming from a), tap.d(9)) #>> '{error,kind}', 'not_found',
  'the trainer gets not_found');
select is(tap.move(:t2, gen_random_uuid(), (select upcoming from a), tap.d(9)) #>> '{error,kind}', 'not_found',
  'another trainer gets not_found');
select is(tap.move(:c4, gen_random_uuid(), (select upcoming from a), tap.d(9)) #>> '{error,kind}', 'not_found',
  'another client gets not_found');
select is(tap.move(:c2, gen_random_uuid(), (select past from a), tap.d(9)) #>> '{error,code}', 'past',
  'a past assignment is refused');
select is(tap.move(:c2, gen_random_uuid(), (select upcoming from a), null) #>> '{error,code}', 'required',
  'a missing date is refused');
select is(tap.move(:c2, gen_random_uuid(), (select upcoming from a), 'infinity') #>> '{error,code}', 'invalid',
  'an infinite date is refused');
select is((select due_date from public.coaching_plan_assignments where id = (select upcoming from a)),
  current_date + 2, 'no refusal moved it');

create temp table m as select tap.move(:c2, '7e950300-0000-4000-8000-000000000001', (select upcoming from a),
  tap.d(9)) as r;
select is((select r #>> '{value,dueDate}' from m), tap.d(9), 'the client moves an upcoming assignment');
select is((select r #>> '{value,originalDueDate}' from m), tap.d(2), 'the answer keeps the original date');
select results_eq(
  $$ select original_due_date, counted_week, moved_by from public.coaching_plan_assignments
      where id = (select upcoming from a) $$,
  $$ select original_due_date, counted_week, client_id from before $$,
  'the row keeps its original date and counted week, and names who moved it');
select is(tap.move(:c2, '7e950300-0000-4000-8000-000000000001', (select upcoming from a), tap.d(9)),
  (select r from m), 'the same operation id answers once');
select is(tap.move(:c2, '7e950300-0000-4000-8000-000000000001', (select upcoming from a), tap.d(10))
  #>> '{error,kind}', 'operation_conflict', 'the same operation id with another date conflicts');
select is((select due_date from public.coaching_plan_assignments where id = (select upcoming from a)),
  current_date + 9, 'and moves nothing');
select is(tap.move(:c2, gen_random_uuid(), (select today from a), tap.d(1)) #>> '{ok}', 'true',
  'an assignment due today can move');

-- A move to the date it already has changes nothing.
select is(tap.move(:c3, gen_random_uuid(), (select same from a), tap.d(2)) #>> '{ok}', 'true', 'same date is ok');
select is((select moved_at from public.coaching_plan_assignments where id = (select same from a)), null,
  'and is not recorded as a move');

select * from finish();
rollback;
