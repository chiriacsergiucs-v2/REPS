-- Personal goals (WP-096; F-093 Personal calorie and macro goals; ADR-026, D-482, D-485): the server half of T-269..T-273.
-- Synthetic accounts only. Authorization first: a trainer writes a goal only with an active nutrition grant and only as
-- a separate record; a revoked grant hides the trainer goal; another account reads no goal.
begin;
\ir _helpers.psql
\ir _coaching_fixture.psql
select plan(23);

select tap.new_account('f9500000-0000-4000-8000-0000000000a1', 'goal-owner@example.test');
select tap.new_account('f9500000-0000-4000-8000-0000000000a2', 'goal-other@example.test');
\set g  '''f9500000-0000-4000-8000-0000000000a1'''
\set o  '''f9500000-0000-4000-8000-0000000000a2'''

create function tap.goal(p_sub uuid, p_op uuid, p_input jsonb) returns jsonb language sql as $$
  select tap.as_role('authenticated', p_sub, format('select public.food_save_goal(%L::uuid, %L::jsonb)', p_op, p_input));
$$;
create function tap.tgoal(p_sub uuid, p_op uuid, p_client uuid, p_input jsonb) returns jsonb language sql as $$
  select tap.as_role('authenticated', p_sub, format('select public.food_set_trainer_goal(%L::uuid, %L::uuid, %L::jsonb)',
    p_op, p_client, p_input));
$$;
create function tap.goals(p_sub uuid) returns jsonb language sql as $$
  select tap.as_role('authenticated', p_sub, 'select public.food_get_goals()')->'value';
$$;
create function tap.goal_input(p_energy text, p_from text default '2026-12-01', p_unit text default 'kcal',
  p_extra jsonb default '{}'::jsonb) returns jsonb language sql as $$
  select jsonb_build_object('energy', jsonb_build_object('value', p_energy, 'unit', p_unit), 'effectiveFrom', p_from) || p_extra;
$$;

-- T-269 (AC-F093-01): the client saves a goal; it is her own record.
select is(tap.goal(:g, 'f9500000-0000-4000-8000-000000000001', tap.goal_input('2200', '2026-12-01', 'kcal',
  '{"proteinG":"140","fatG":"70","carbohydrateG":"250"}'))#>> '{value,ok}', 'true', 'T-269 the goal is saved');
select is(tap.as_role('authenticated', :g, $$ select jsonb_build_object('by_self', set_by = client_id,
    'energy', energy_value::text, 'unit', energy_unit, 'p', protein_g::text, 'f', fat_g::text, 'c', carbohydrate_g::text,
    'from', effective_from) from public.food_goals $$)->'value',
  '{"by_self":true,"energy":"2200","unit":"kcal","p":"140","f":"70","c":"250","from":"2026-12-01"}'::jsonb,
  'T-269 the goal stores its values and is set by the client');
select is(tap.goals(:g)#>> '{0,energy,value}', '2200', 'T-269 getGoals returns the goal');

-- T-270 (AC-F093-02, AC-F093-03): 0, negative, text and a negative macro store nothing; a repeat stores one goal.
select is(tap.goal(:g, 'f9500000-0000-4000-8000-000000000010', tap.goal_input('0'))#>> '{value,error,kind}', 'invalid',
  'T-270 an energy of 0 is refused');
select is(tap.goal(:g, 'f9500000-0000-4000-8000-000000000011', tap.goal_input('-5'))#>> '{value,error,kind}', 'invalid',
  'T-270 a negative energy is refused');
select is(tap.goal(:g, 'f9500000-0000-4000-8000-000000000012', tap.goal_input('abc'))#>> '{value,error,kind}', 'invalid',
  'T-270 a non-numeric energy is refused');
select is(tap.goal(:g, 'f9500000-0000-4000-8000-000000000013', tap.goal_input('2000', '2026-12-01', 'kcal',
  '{"fatG":"-1"}'))#>> '{value,error,field}', 'fatG', 'T-270 a negative macro names its field');
select is(tap.goal(:g, 'f9500000-0000-4000-8000-000000000014', tap.goal_input('2000', '2026-12-01', 'cal'))
  #>> '{value,error,kind}', 'invalid', 'T-270 an unknown unit is refused');
select is((select count(*) from public.food_goals where client_id = :g), 1::bigint, 'T-270 refused saves store nothing');
select is(tap.goal(:g, 'f9500000-0000-4000-8000-000000000001', tap.goal_input('2200', '2026-12-01', 'kcal',
  '{"proteinG":"140","fatG":"70","carbohydrateG":"250"}'))#>> '{value,ok}', 'true', 'T-270 the same operation id answers again');
select is((select count(*) from public.food_goals where client_id = :g), 1::bigint, 'T-270 the repeat stores one goal');

-- T-271 (AC-F093-06): a trainer with the nutrition grant writes a separate record; the client's own goal is unchanged.
select tap.goal(:c3, 'f9500000-0000-4000-8000-000000000020', tap.goal_input('1800'));
select is(tap.tgoal(:t, 'f9500000-0000-4000-8000-000000000021', :c3, tap.goal_input('2200', '2026-12-08'))
  #>> '{value,ok}', 'true', 'T-271 the trainer saves a goal for the client');
select is(tap.as_role('postgres', null, format($q$ select jsonb_agg(jsonb_build_object('by_trainer', set_by = %L::uuid,
    'energy', energy_value::text) order by effective_from) from public.food_goals where client_id = %L::uuid $q$, :t, :c3))->'value',
  '[{"by_trainer":false,"energy":"1800"},{"by_trainer":true,"energy":"2200"}]'::jsonb,
  'T-271 two separate records: the client''s own and the trainer''s');
select is(tap.goals(:c3)#>> '{0,setBy}', :t, 'T-271 the client reads the trainer goal with its author');
select is(jsonb_array_length(tap.goals(:c3)), 2, 'T-271 the client reads both goals');

-- T-272 (AC-F093-07): denied without a grant, for an unconnected trainer, for a client acting as trainer; nothing stored.
select is(tap.tgoal(:t, 'f9500000-0000-4000-8000-000000000030', :c2, tap.goal_input('2000'))#>> '{value,error,kind}',
  'denied', 'T-272 a trainer without the nutrition grant is denied');
select is(tap.tgoal(:t2, 'f9500000-0000-4000-8000-000000000031', :c3, tap.goal_input('2000'))#>> '{value,error,kind}',
  'denied', 'T-272 an unconnected trainer is denied');
select is(tap.tgoal(:c3, 'f9500000-0000-4000-8000-000000000032', :c3, tap.goal_input('2000'))#>> '{value,error,kind}',
  'denied', 'T-272 a client cannot use the trainer path for herself');
insert into public.consent_grant_versions (relationship_id, client_id, trainer_id, category, version, state, changed_by,
  operation_id)
values (:r3, :c3, :t, 'nutrition', 2, 'not_shared', :c3, gen_random_uuid());
select is(tap.tgoal(:t, 'f9500000-0000-4000-8000-000000000033', :c3, tap.goal_input('2400'))#>> '{value,error,kind}',
  'denied', 'T-272 after a revoke the trainer is denied');
select is(tap.as_role('postgres', null, format($q$ select count(*) from public.food_goals where client_id = %L::uuid $q$, :c3))
  ->'value', '2'::jsonb, 'T-272 denied saves store nothing');
select is(jsonb_array_length(tap.goals(:c3)), 1, 'T-272 after the revoke the client no longer reads the trainer goal');

-- T-273 (AC-F093-08): another account and a trainer without a grant read no goal; the owner reads hers.
select is(tap.as_role('authenticated', :o, 'select count(*) from public.food_goals')->'value', '0'::jsonb,
  'T-010 T-273 another account reads no goal');
select is(tap.as_role('authenticated', :t, format($q$ select count(*) from public.food_goals where client_id = %L::uuid $q$, :c3))
  ->'value', '0'::jsonb, 'T-010 T-273 the trainer reads nothing after the revoke');

select * from finish();
rollback;
