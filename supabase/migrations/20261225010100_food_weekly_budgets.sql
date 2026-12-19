-- food_weekly_budgets, food_set_weekly_budget and food_week_progress (Task 211, PT-409; PF-107 Flexible weekly calorie
-- budget). Source: ADR-025 (one additive owner-only food pattern, cited per Questions 53 and 64: own row type,
-- `client_id`, row-level security, a command with an operation id, no trainer path), ADR-010 (idempotent commands),
-- ADR-012 (errors are values), BR-003, BR-010, BR-012. Forward-only and additive: one table, one command, one read.
--
-- A week starts on Monday (D-334, Question 115) and the budget resets on Monday: nothing rolls into the next week, so
-- this migration stores no carry-over. One row per client and week holds the energy budget in kcal and the date it
-- takes effect inside that week (default: the Monday). The read sums the owner's live entries over the seven journal
-- dates of the week (BR-010) and returns one subtotal per energy unit; kcal and kJ are never converted or combined
-- (BR-003, BR-012). Owner-only: the select policy allows the owner and no one else and no `private.can_read` call
-- exists, so a trainer reads nothing, with or without a grant (BR-025). Writes go only through the command.

create table public.food_weekly_budgets (
  client_id         uuid not null references public.identity_profiles (id) on delete cascade,
  week_start        date not null check (extract(isodow from week_start) = 1),
  energy_kcal       numeric not null check (energy_kcal >= 0),
  effective_from    date not null,
  revision          integer not null default 1 check (revision >= 1),
  updated_at        timestamptz not null default now(),
  last_operation_id uuid not null,
  primary key (client_id, week_start),
  check (effective_from between week_start and week_start + 6)
);
alter table public.food_weekly_budgets enable row level security;
grant select on public.food_weekly_budgets to authenticated;
create policy food_weekly_budgets_owner on public.food_weekly_budgets
  for select to authenticated using (client_id = (select auth.uid()));

-- food_set_weekly_budget: the actor is the session account, never a parameter. Input: weekStart (a Monday),
-- energyKcal (a number, zero or more) and an optional effectiveFrom inside the week. A repeat of an operation id returns
-- the stored result; a new operation id for the same week replaces the row and adds one revision.
create function public.food_set_weekly_budget(p_operation_id uuid, p_input jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_prior jsonb; v_week date; v_kcal numeric; v_from date; cur public.food_weekly_budgets; v_result jsonb;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_operation_id is null then return private.err('invalid', '{"field":"operationId","code":"required"}'); end if;
  v_prior := private.op_begin(p_operation_id, 'food_set_weekly_budget', coalesce(p_input, '{}'::jsonb));
  if v_prior is not null then return v_prior; end if;

  if p_input->>'weekStart' is null or p_input->>'weekStart' !~ '^\d{4}-\d{2}-\d{2}$' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"weekStart","code":"required"}'));
  end if;
  begin
    v_week := (p_input->>'weekStart')::date;
  exception when others then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"weekStart","code":"invalid"}'));
  end;
  if extract(isodow from v_week) <> 1 then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"weekStart","code":"not_monday"}'));
  end if;

  if jsonb_typeof(p_input->'energyKcal') is distinct from 'number' then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"energyKcal","code":"required"}'));
  end if;
  v_kcal := (p_input->>'energyKcal')::numeric;
  if v_kcal < 0 then
    return private.op_finish(p_operation_id, private.err('invalid', '{"field":"energyKcal","code":"negative"}'));
  end if;

  v_from := v_week;
  if p_input ? 'effectiveFrom' and p_input->'effectiveFrom' <> 'null'::jsonb then
    if p_input->>'effectiveFrom' !~ '^\d{4}-\d{2}-\d{2}$' then
      return private.op_finish(p_operation_id, private.err('invalid', '{"field":"effectiveFrom","code":"invalid"}'));
    end if;
    begin
      v_from := (p_input->>'effectiveFrom')::date;
    exception when others then
      return private.op_finish(p_operation_id, private.err('invalid', '{"field":"effectiveFrom","code":"invalid"}'));
    end;
    if v_from not between v_week and v_week + 6 then
      return private.op_finish(p_operation_id, private.err('invalid', '{"field":"effectiveFrom","code":"out_of_week"}'));
    end if;
  end if;

  insert into public.food_weekly_budgets as b (client_id, week_start, energy_kcal, effective_from, last_operation_id)
  values (auth.uid(), v_week, v_kcal, v_from, p_operation_id)
  on conflict (client_id, week_start) do update
    set energy_kcal = excluded.energy_kcal, effective_from = excluded.effective_from, revision = b.revision + 1,
        updated_at = now(), last_operation_id = excluded.last_operation_id
  returning * into cur;
  v_result := private.ok(jsonb_build_object('weekStart', cur.week_start, 'energyKcal', trim_scale(cur.energy_kcal)::text,
    'effectiveFrom', cur.effective_from, 'revision', cur.revision));
  return private.op_finish(p_operation_id, v_result);
end $$;

-- food_week_progress: the caller's budget for the week (null when none is set) and one subtotal per energy unit over
-- the seven journal dates, Monday to Sunday (BR-010). The caller is the session account; a start that is not a Monday
-- is a typed `invalid`. Totals are computed here, never stored (ADR-025 rule 4).
create function public.food_week_progress(p_week_start date)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_budget jsonb; v_subtotals jsonb;
begin
  if auth.uid() is null then return private.err('unauthenticated'); end if;
  if p_week_start is null then return private.err('invalid', '{"field":"weekStart","code":"required"}'); end if;
  if extract(isodow from p_week_start) <> 1 then
    return private.err('invalid', '{"field":"weekStart","code":"not_monday"}');
  end if;
  select jsonb_build_object('energyKcal', trim_scale(b.energy_kcal)::text, 'effectiveFrom', b.effective_from,
      'revision', b.revision)
    into v_budget from public.food_weekly_budgets b
   where b.client_id = auth.uid() and b.week_start = p_week_start;
  select coalesce(jsonb_agg(jsonb_build_object('energyUnit', s.energy_unit, 'total', trim_scale(s.total)::text,
      'entryCount', s.entry_count) order by s.energy_unit), '[]'::jsonb)
    into v_subtotals
    from (select e.energy_unit, sum(e.energy_value) as total, count(*) as entry_count
            from public.food_entries e
           where e.client_id = auth.uid() and e.deleted_at is null
             and e.journal_date between p_week_start and p_week_start + 6
           group by e.energy_unit) s;
  return private.ok(jsonb_build_object('weekStart', p_week_start, 'budget', v_budget, 'subtotals', v_subtotals));
end $$;

-- Exposed functions of this group (§4.8, D-438): last statement of the file.
grant execute on function public.food_set_weekly_budget(uuid, jsonb) to authenticated;
grant execute on function public.food_week_progress(date) to authenticated;
