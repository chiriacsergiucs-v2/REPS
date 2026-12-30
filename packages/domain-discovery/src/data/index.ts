// discovery data (Task 498, F-076; ADR-057): the owner's own profile and the published profiles are read through the
// backend door, and the one command goes through the command layer (C-PL-01). The database decides what each account
// sees (ADR-009). Publishing makes a text visible to others, so the command keeps no device record: it is never resent
// on its own at a later launch (retryCommand). Nothing is logged (QG-05).
import { query, readError, retryCommand } from '@reps/backend';
import type { CommandError, ReadError as BackendReadError, RunOptions } from '@reps/backend';
import { err, ok, type Result } from '@reps/shared/result';
import type { Invalid, NotFound, StaleRevision } from '@reps/shared/errors';
import type { AccountId, Uuid } from '@reps/shared/ids';
import type { Instant } from '@reps/shared/time';
import { profileText, type ProfileText, type PublishedProfile, type TrainerProfile } from '../model/index.ts';

export type DiscoveryReadError = BackendReadError;
export type PublishProfileError = CommandError<Invalid | StaleRevision<TrainerProfile>>;
export type DiscoveryCommandOpts = Pick<RunOptions, 'operationId' | 'accountId'>;
/** `baseRevision` is null when the account has no profile yet. */
export type PublishProfileInput = { text: ProfileText; published: boolean; baseRevision: number | null };

export interface DiscoveryData {
  /** The signed-in account's own profile, published or not; null when there is none. */
  getOwnProfile(input: { accountId: AccountId }): Promise<Result<TrainerProfile | null, DiscoveryReadError>>;
  /** A published profile by its link; one that is unpublished or absent answers the same `not_found`. */
  getPublishedProfile(input: { profileId: Uuid }): Promise<Result<PublishedProfile, NotFound | DiscoveryReadError>>;
  /** Saves the profile and sets whether it is published. */
  publishProfile(
    input: PublishProfileInput,
    opts: DiscoveryCommandOpts,
  ): Promise<Result<TrainerProfile, PublishProfileError>>;
}

const TEXT_COLUMNS = 'profile_id, name, description, services, conditions, availability';
type TextRow = ProfileText & { profile_id: string };
type OwnRow = TextRow & { published: boolean; revision: number; updated_at: string };

const toPublished = (row: TextRow): PublishedProfile => ({ ...profileText(row), profileId: row.profile_id as Uuid });

export const discoveryData: DiscoveryData = {
  async getOwnProfile({ accountId }) {
    const rows = await query<OwnRow>('discovery_trainer_profiles', `${TEXT_COLUMNS}, published, revision, updated_at`, {
      account_id: accountId,
    });
    if (!rows.ok) return err(readError(rows.error));
    const row = rows.value[0];
    if (!row) return ok(null);
    return ok({
      ...toPublished(row),
      published: row.published,
      revision: row.revision,
      updatedAt: row.updated_at as Instant,
    });
  },

  async getPublishedProfile({ profileId }) {
    const rows = await query<TextRow>('discovery_published_profiles', TEXT_COLUMNS, { profile_id: profileId });
    if (!rows.ok) return err(readError(rows.error));
    const row = rows.value[0];
    return row ? ok(toPublished(row)) : err({ kind: 'not_found' });
  },

  publishProfile({ text, published, baseRevision }, opts) {
    return retryCommand<TrainerProfile, Invalid | StaleRevision<TrainerProfile>>(
      'discovery_publish_profile',
      {
        p_name: text.name,
        p_description: text.description,
        p_services: text.services,
        p_conditions: text.conditions,
        p_availability: text.availability,
        p_published: published,
        p_base_revision: baseRevision,
      },
      opts.operationId,
    );
  },
};
