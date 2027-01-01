-- C-CH-13: the unread counts leave out the notes of a deleted session; restoring the session brings them back (the
-- read stores nothing). Redefined whole from 20261214130220_coaching_unread_notes.sql; only the join is new. The grant
-- stays. Forward-only (QG-10).
create or replace function public.coaching_unread_note_counts()
returns jsonb language sql stable security definer set search_path = '' as $$
  select case when auth.uid() is null then private.err('unauthenticated')
    else private.ok(coalesce((
      select jsonb_agg(jsonb_build_object('sessionId', u.session_id, 'unreadCount', u.n) order by u.session_id)
      from (
        select n.session_id, count(*)::integer as n
        from public.coaching_session_notes n
        join public.strength_sessions s on s.id = n.session_id and s.deleted_at is null
        where n.client_id = auth.uid()
          and not exists (select 1 from public.measurement_events e
                          where e.event_type = 'note_displayed' and e.note_id = n.id)
        group by n.session_id) u), '[]'::jsonb))
  end;
$$;
