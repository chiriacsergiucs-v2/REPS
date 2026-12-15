-- Water entries (WP-093; F-091 Water tracking; ADR-025, D-477): the server half of T-247, T-248, T-249. Synthetic
-- accounts only. Authorization first: the owner reads her rows and her total, an unrelated account and the author
-- trainer with a nutrition grant read none, and every write is a command.
begin;
\ir _helpers.psql
\ir _coaching_fixture.psql
select plan(18);

select tap.new_account('f9100000-0000-4000-8000-0000000000a1', 'water-owner@example.test');
\set w '''f9100000-0000-4000-8000-0000000000a1'''

create function tap.water(p_sub uuid, p_op uuid, p_entry jsonb) returns jsonb language sql as $$
  select tap.as_role('authenticated', p_sub, format('select public.food_save_water(%L::uuid, %L::jsonb)', p_op, p_entry));
$$;
create function tap.water_del(p_sub uuid, p_op uuid, p_id uuid, p_base int, p_deleted boolean) returns jsonb
language sql as $$
  select tap.as_role('authenticated', p_sub, format('select public.food_set_water_deleted(%L::uuid, %L::uuid, %L::int, %L::boolean)',
    p_op, p_id, p_base, p_deleted));
$$;
create function tap.water_input(p_ml jsonb, p_date text default '2026-12-07') returns jsonb language sql as $$
  select jsonb_build_object('journalDate', p_date, 'amountMl', p_ml, 'entryZone', 'Europe/Bucharest');
$$;
create function tap.water_total(p_sub uuid, p_date date) returns jsonb language sql as $$
  select tap.as_role('authenticated', p_sub, format($q$ select coalesce((select total_ml from public.food_water_day_totals
    where journal_date = %L::date), 0) $q$, p_date))->'value';
$$;

-- T-248 (AC-F091-01, AC-F091-02): 250 ml then 500 ml give 750; deleting the 250 gives 500; restoring it gives 750.
select is(tap.water(:w, 'f9100000-0000-4000-8000-000000000001', tap.water_input('250'))#>> '{value,ok}', 'true',
  'T-248 the first save is accepted');
select is(tap.water(:w, 'f9100000-0000-4000-8000-000000000002', tap.water_input('500'))#>> '{value,ok}', 'true',
  'T-248 the second save is accepted');
select is(tap.water_total(:w, '2026-12-07'), '750'::jsonb, 'T-248 the total is 750 ml');
select is(tap.water_del(:w, 'f9100000-0000-4000-8000-000000000003',
  (select id from public.food_water_entries where created_operation_id = 'f9100000-0000-4000-8000-000000000001'), 1, true)
  #>> '{value,ok}', 'true', 'T-248 the 250 ml entry is deleted');
select is(tap.water_total(:w, '2026-12-07'), '500'::jsonb, 'T-248 the total is 500 ml after the delete');
select is(tap.water_del(:w, 'f9100000-0000-4000-8000-000000000004',
  (select id from public.food_water_entries where created_operation_id = 'f9100000-0000-4000-8000-000000000001'), 2, false)
  #>> '{value,value,revision}', '3', 'T-248 the restore bumps the revision');
select is(tap.water_total(:w, '2026-12-07'), '750'::jsonb, 'T-248 the total is 750 ml after the restore');
select is(tap.water_del(:w, 'f9100000-0000-4000-8000-000000000005',
  (select id from public.food_water_entries where created_operation_id = 'f9100000-0000-4000-8000-000000000001'), 1, true)
  #>> '{value,error,kind}', 'stale_revision', 'T-248 a stale base revision is refused with the current value');

-- T-249 (AC-F091-03, AC-F091-04): 0, negative, decimal, text and missing amounts store nothing; a repeated operation
-- id stores one entry.
select is(tap.water(:w, 'f9100000-0000-4000-8000-000000000010', tap.water_input('0'))#>> '{value,error,kind}',
  'invalid', 'T-249 0 ml is refused');
select is(tap.water(:w, 'f9100000-0000-4000-8000-000000000011', tap.water_input('-250'))#>> '{value,error,kind}',
  'invalid', 'T-249 a negative amount is refused');
select is(tap.water(:w, 'f9100000-0000-4000-8000-000000000012', tap.water_input('2.5'))#>> '{value,error,kind}',
  'invalid', 'T-249 a decimal amount is refused, never rounded');
select is(tap.water(:w, 'f9100000-0000-4000-8000-000000000013', tap.water_input('"250"'))#>> '{value,error,kind}',
  'invalid', 'T-249 an amount sent as text is refused');
select is((select count(*) from public.food_water_entries), 2::bigint, 'T-249 refused saves store nothing');
select is(tap.water(:w, 'f9100000-0000-4000-8000-000000000001', tap.water_input('250'))#>> '{value,ok}', 'true',
  'T-249 the same operation id answers again');
select is((select count(*) from public.food_water_entries), 2::bigint, 'T-249 the repeat stores no second entry');

-- T-247 (AC-F091-05): another client and the author trainer with a nutrition grant read no row and no total.
select is(tap.as_role('authenticated', :c3, 'select count(*) from public.food_water_entries')->'value', '0'::jsonb,
  'T-247 an unrelated account reads no water entry');
select tap.water(:c3, 'f9100000-0000-4000-8000-000000000020', tap.water_input('300', '2026-12-08'));
select is(tap.as_role('authenticated', :t, 'select count(*) from public.food_water_entries')->'value', '0'::jsonb,
  'T-247 the trainer with a nutrition grant reads no water entry');
select is(tap.as_role('authenticated', :t, 'select count(*) from public.food_water_day_totals')->'value', '0'::jsonb,
  'T-247 the trainer reads no water total');

select * from finish();
rollback;
