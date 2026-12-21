-- Nice-to-have A6-6 and A7-10 of the 2026-12-20 issue ledger (Tasks 851 and 855): lookup and foreign-key columns that
-- have no usable index. A trainer's connection list, the policies that filter on trainer_id, and the cascades from an
-- account or relationship delete read these tables by those columns; without an index each is a sequential scan. The
-- tables are small today, so this is cheap insurance, not a fix for a slow read.
--   consent_relationships: the read policy is `uid in (client_id, trainer_id)`; the only index is partial on
--     (client_id, trainer_id) where state = 'accepted', which does not serve trainer_id.
--   coaching_session_notes: trainer_id, relationship_id and grant_version_id (the cascade targets and the policy column).
--   coaching_preparation_notes: trainer_id (its policy filters on it).
--   consent_invitations: accepted_by, replaces_id and relationship_id (set-null and cascade scans).
--   food_suggestion_states.entry_id: deleting a food entry runs ON DELETE SET NULL by entry_id.
--   coaching_week_tags.set_by: the foreign key to identity_profiles cascades by set_by.
-- Forward-only (QG-10): indexes only, no row and no policy changes.
create index if not exists consent_relationships_trainer on public.consent_relationships (trainer_id);
create index if not exists coaching_session_notes_trainer on public.coaching_session_notes (trainer_id);
create index if not exists coaching_session_notes_relationship on public.coaching_session_notes (relationship_id);
create index if not exists coaching_session_notes_grant_version on public.coaching_session_notes (grant_version_id);
create index if not exists coaching_preparation_notes_trainer on public.coaching_preparation_notes (trainer_id);
create index if not exists consent_invitations_accepted_by on public.consent_invitations (accepted_by) where accepted_by is not null;
create index if not exists consent_invitations_replaces on public.consent_invitations (replaces_id) where replaces_id is not null;
create index if not exists consent_invitations_relationship on public.consent_invitations (relationship_id) where relationship_id is not null;
create index if not exists food_suggestion_states_entry on public.food_suggestion_states (entry_id) where entry_id is not null;
create index if not exists coaching_week_tags_set_by on public.coaching_week_tags (set_by);
