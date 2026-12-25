-- transfer_preview_undo (ledger P6-22; PF-120 / F-053): for the session ids of one import batch, the caller's live ones
-- with their date, set count and revision, so the preview no longer reads the whole history. Invoker rights: row-level
-- security applies, the health consent included (ADR-009, ADR-044). A read only; `transfer_undo_import` still decides
-- what is removed.

create function public.transfer_preview_undo(p_session_ids uuid[])
returns jsonb language sql stable security invoker set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('sessionId', s.id, 'sessionDate', s.session_date,
    'setCount', (select count(*) from public.strength_sets t where t.session_id = s.id), 'revision', s.revision)
    order by s.session_date, s.confirmed_at, s.id), '[]'::jsonb)
  from public.strength_sessions s
  where s.client_id = (select auth.uid()) and s.deleted_at is null and s.id = any (p_session_ids);
$$;

-- Exposed function of this group (§4.8, D-438): last statement of the file.
grant execute on function public.transfer_preview_undo(uuid[]) to authenticated;
