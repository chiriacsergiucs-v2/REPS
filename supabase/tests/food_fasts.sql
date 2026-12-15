-- Fasts (WP-094; F-092 Intermittent fasting timer; ADR-025, D-478): the server half of T-250..T-253. Synthetic accounts
-- only. One open fast per owner; end not before start; stale revisions refused; owner-only reads.
begin;
\ir _helpers.psql
\ir _coaching_fixture.psql
select plan(16);

select tap.new_account('f9200000-0000-4000-8000-0000000000a1', 'fast-owner@example.test');
\set w '''f9200000-0000-4000-8000-0000000000a1'''

create function tap.fast_start(p_sub uuid, p_op uuid, p_at timestamptz) returns jsonb language sql as $$
  select tap.as_role('authenticated', p_sub, format('select public.food_start_fast(%L::uuid, %L::timestamptz)', p_op, p_at));
$$;
create function tap.fast_end(p_sub uuid, p_op uuid, p_id uuid, p_at timestamptz) returns jsonb language sql as $$
  select tap.as_role('authenticated', p_sub, format('select public.food_end_fast(%L::uuid, %L::uuid, %L::timestamptz)',
    p_op, p_id, p_at));
$$;
create function tap.fast_revise(p_sub uuid, p_op uuid, p_id uuid, p_base int, p_start timestamptz, p_end timestamptz)
returns jsonb language sql as $$
  select tap.as_role('authenticated', p_sub, format('select public.food_revise_fast(%L::uuid, %L::uuid, %L::int, %L::timestamptz, %L::timestamptz)',
    p_op, p_id, p_base, p_start, p_end));
$$;

-- T-250 (AC-F092-01, AC-F092-02): a fast starts open; a second start is refused and changes nothing.
select is(tap.fast_start(:w, 'f9200000-0000-4000-8000-000000000001', '2026-12-07 20:00+00')#>> '{value,ok}', 'true',
  'T-250 a fast starts');
select is((select count(*) from public.food_fasts where ended_at is null), 1::bigint, 'T-250 it is open');
select is(tap.fast_start(:w, 'f9200000-0000-4000-8000-000000000002', '2026-12-07 21:00+00')#>> '{value,error,kind}',
  'already_open', 'T-250 a second start returns already_open');
select is((select count(*) from public.food_fasts), 1::bigint, 'T-250 the second start stored nothing');
select is(tap.fast_start(:w, 'f9200000-0000-4000-8000-000000000001', '2026-12-07 20:00+00')#>> '{value,ok}', 'true',
  'T-250 the same operation id answers again with the first result');

-- T-251 (AC-F092-03): the end is stored; an end before the start is refused; an ended fast cannot end again.
select is(tap.fast_end(:w, 'f9200000-0000-4000-8000-000000000003',
  (select id from public.food_fasts), '2026-12-07 19:00+00')#>> '{value,error,kind}', 'end_before_start',
  'T-251 an end before the start is refused');
select is(tap.fast_end(:w, 'f9200000-0000-4000-8000-000000000004',
  (select id from public.food_fasts), '2026-12-08 12:00+00')#>> '{value,ok}', 'true', 'T-251 the fast ends');
select is((select ended_at from public.food_fasts), '2026-12-08 12:00+00'::timestamptz, 'T-251 the end instant is stored');
select is(tap.fast_end(:w, 'f9200000-0000-4000-8000-000000000005',
  (select id from public.food_fasts), '2026-12-08 13:00+00')#>> '{value,error,kind}', 'not_open',
  'T-251 an ended fast cannot be ended again');

-- T-252 (AC-F092-04): a revision under the current revision is stored; a stale one returns the current values.
select is(tap.fast_revise(:w, 'f9200000-0000-4000-8000-000000000006', (select id from public.food_fasts), 2,
  '2026-12-07 19:30+00', '2026-12-08 12:00+00')#>> '{value,value,revision}', '3', 'T-252 the revision is stored');
select is(tap.fast_revise(:w, 'f9200000-0000-4000-8000-000000000007', (select id from public.food_fasts), 2,
  '2026-12-07 18:00+00', '2026-12-08 12:00+00')#>> '{value,error,kind}', 'stale_revision',
  'T-252 a stale base revision is refused');
select is(tap.fast_revise(:w, 'f9200000-0000-4000-8000-000000000008', (select id from public.food_fasts), 3,
  '2026-12-08 13:00+00', '2026-12-08 12:00+00')#>> '{value,error,kind}', 'end_before_start',
  'T-252 a revision with the end before the start is refused');
select is((select started_at from public.food_fasts), '2026-12-07 19:30+00'::timestamptz,
  'T-252 refused revisions change nothing');

-- T-253 (AC-F092-05): another client and the author trainer with a nutrition grant read no fast.
select is(tap.as_role('authenticated', :c3, 'select count(*) from public.food_fasts')->'value', '0'::jsonb,
  'T-253 an unrelated account reads no fast');
select tap.fast_start(:c3, 'f9200000-0000-4000-8000-000000000020', '2026-12-08 08:00+00');
select is(tap.as_role('authenticated', :t, 'select count(*) from public.food_fasts')->'value', '0'::jsonb,
  'T-253 the trainer with a nutrition grant reads no fast');
select is(tap.as_role('anon', null, 'select count(*) from public.food_fasts')->>'sqlstate', '42501',
  'T-253 the anonymous role reaches nothing');

select * from finish();
rollback;
