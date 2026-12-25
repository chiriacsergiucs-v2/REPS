-- strength_daily_series (ledger P6-21; PF-051): sessions and sets per date of the caller's live sessions in an
-- inclusive civil range, counted in the database so no session or set is sent to the device to be counted. Invoker
-- rights: row-level security applies, the health consent included (ADR-009, ADR-044). Sets excluded from comparison are
-- not counted (BR-016); no load is summed. A day whose sessions have no counted set stays in, with 0 sets.

create function public.strength_daily_series(p_from date, p_to date)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('sessionDate', d.session_date, 'sessionCount', d.session_count,
    'setCount', d.set_count) order by d.session_date), '[]'::jsonb)
  from (
    select s.session_date, count(distinct s.id) as session_count,
           count(t.id) filter (where not t.excluded_from_comparison) as set_count
    from public.strength_sessions s
    left join public.strength_sets t on t.session_id = s.id
    where s.client_id = (select auth.uid()) and s.deleted_at is null and s.session_date between p_from and p_to
    group by s.session_date
  ) d;
$$;

-- Exposed function of this group (§4.8, D-438): last statement of the file.
grant execute on function public.strength_daily_series(date, date) to authenticated;
