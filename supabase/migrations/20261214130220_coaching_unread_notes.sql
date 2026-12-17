-- coaching_unread_notes (G-001, RV3-014, D-463; C-CH-13): the client's read of how many trainer notes per session she
-- has not yet seen. "Unread" is defined by the existing note-displayed event (C-CH-04, B:706): a note is unread for its
-- client until a `note_displayed` event exists for it. Read-only, owner-only: the function filters on auth.uid() as the
-- note's client, so no other account, and not the author trainer, gets a row. It runs with its owner's rights only
-- because `measurement_events` has no client policy and no client grant (ADR-016); nothing else of that table is
-- reachable through it, and no new grant on any table is made. A note whose display event could not be written
-- (BR-044: the event is best-effort) stays unread; opening the session records it again.
create function public.coaching_unread_note_counts()
returns jsonb language sql stable security definer set search_path = '' as $$
  select case when auth.uid() is null then private.err('unauthenticated')
    else private.ok(coalesce((
      select jsonb_agg(jsonb_build_object('sessionId', u.session_id, 'unreadCount', u.n) order by u.session_id)
      from (
        select n.session_id, count(*)::integer as n
        from public.coaching_session_notes n
        where n.client_id = auth.uid()
          and not exists (select 1 from public.measurement_events e
                          where e.event_type = 'note_displayed' and e.note_id = n.id)
        group by n.session_id) u), '[]'::jsonb))
  end;
$$;

-- Exposed functions of this group (§4.8, D-438): last statement of the file.
grant execute on function public.coaching_unread_note_counts() to authenticated;
