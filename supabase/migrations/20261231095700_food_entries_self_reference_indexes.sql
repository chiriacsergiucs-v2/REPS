-- Partial indexes on the two self-references of food_entries. Deleting an entry (account deletion) checks the rows that
-- name it: `copied_from` is ON DELETE SET NULL and `replaced_by` is a plain reference; without an index each check scans
-- the table. Most rows hold null, so the indexes hold only the rows with a reference, as in 20261231091000.
-- Forward-only (QG-10): indexes only, no row and no policy changes.

create index if not exists food_entries_copied_from on public.food_entries (copied_from) where copied_from is not null;
create index if not exists food_entries_replaced_by on public.food_entries (replaced_by) where replaced_by is not null;
