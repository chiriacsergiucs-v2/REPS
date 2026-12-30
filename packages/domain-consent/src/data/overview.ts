// What the signed-in client shares with each trainer (Tasks 1039, 1040; F-064): the newest server-confirmed grant per
// accepted trainer and category, from `consent_sharing_by_recipient`. The window columns are the grant's own; null is no
// bound. Read through the backend door under row-level security (ADR-009).
import { query, readError, type ReadError } from '@reps/backend';
import { err, ok, type Result } from '@reps/shared/result';
import type { Uuid } from '@reps/shared/ids';
import type { Instant } from '@reps/shared/time';
import type { Category, GrantState } from '../model/types.ts';

export type RecipientGrant = {
  relationshipId: Uuid;
  trainerName: string | null;
  category: Category;
  state: GrantState;
  changedAt: Instant;
  entriesFrom: Instant | null;
  entriesUntil: Instant | null;
  accessFrom: Instant | null;
  accessUntil: Instant | null;
};

export interface SharingOverviewData {
  listSharingByRecipient(): Promise<Result<RecipientGrant[], ReadError>>;
}

type Row = {
  relationship_id: string;
  trainer_display_name: string | null;
  category: Category;
  state: GrantState;
  changed_at: string;
  entries_from: string | null;
  entries_until: string | null;
  access_from: string | null;
  access_until: string | null;
};

export const sharingOverviewData: SharingOverviewData = {
  async listSharingByRecipient() {
    const rows = await query<Row>(
      'consent_sharing_by_recipient',
      'relationship_id, trainer_display_name, category, state, changed_at, entries_from, entries_until, ' +
        'access_from, access_until',
    );
    if (!rows.ok) return err(readError(rows.error));
    return ok(
      rows.value.map((r) => ({
        relationshipId: r.relationship_id as Uuid,
        trainerName: r.trainer_display_name,
        category: r.category,
        state: r.state,
        changedAt: r.changed_at as Instant,
        entriesFrom: r.entries_from as Instant | null,
        entriesUntil: r.entries_until as Instant | null,
        accessFrom: r.access_from as Instant | null,
        accessUntil: r.access_until as Instant | null,
      })),
    );
  },
};
