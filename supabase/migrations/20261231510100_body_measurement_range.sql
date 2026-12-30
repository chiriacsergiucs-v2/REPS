-- body_measurements_between (Task 437; ADR-059). The caller's live measurements between two civil dates, both
-- included, oldest first. Security invoker: row-level security decides what is read (own rows, current health consent,
-- ADR-044), so an account without consent gets an empty result. No weight: there is no weight table. Forward-only.
create function public.body_measurements_between(p_from date, p_to date)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'clientId', m.client_id, 'kind', m.kind,
      'value', trim_scale(m.value)::text, 'unit', m.unit, 'journalDate', m.journal_date, 'entryZone', m.entry_zone,
      'deletedAt', m.deleted_at, 'revision', m.revision) order by m.journal_date, m.kind, m.recorded_at, m.id),
    '[]'::jsonb)
  from public.body_measurement_entries m
  where m.client_id = (select auth.uid()) and m.deleted_at is null and m.journal_date between p_from and p_to;
$$;

-- Exposed functions of this group (§4.8, D-438): last statement of the file.
grant execute on function public.body_measurements_between(date, date) to authenticated;
