-- Audit P6-24 (2026-12-24): `coaching_unread_note_counts` and the client branch of `coaching_session_notes_read` filter
-- coaching_session_notes by client_id, which had no index.
-- Forward-only (QG-10): an index only, no row and no policy changes.
create index if not exists coaching_session_notes_client on public.coaching_session_notes (client_id);
