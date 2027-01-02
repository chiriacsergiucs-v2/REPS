// discovery data (Task 498, F-076; ADR-057): the owner's own profile and the published profiles are read through the
// backend door, and the one command goes through the command layer (C-PL-01). The database decides what each account
// sees (ADR-009). Publishing makes a text visible to others, so the command keeps no device record: it is never resent
// on its own at a later launch (retryCommand). Nothing is logged (QG-05).
import { callFunction, query, readError, retryCommand } from '@reps/backend';
import type { CommandError, ReadError as BackendReadError, RunOptions } from '@reps/backend';
import { err, ok, type Result } from '@reps/shared/result';
import type { Invalid, NotFound, StaleRevision } from '@reps/shared/errors';
import type { AccountId, Uuid } from '@reps/shared/ids';
import type { Instant } from '@reps/shared/time';
import {
  profileText,
  type FoundProfile,
  type SearchTerms,
  type Inquiry,
  type InquiryInvitation,
  type InquiryStatus,
  type ProfileText,
  type PublishedProfile,
  type TrainerProfile,
} from '../model/index.ts';

export type DiscoveryReadError = BackendReadError;
export type PublishProfileError = CommandError<Invalid | StaleRevision<TrainerProfile>>;
export type DiscoveryCommandOpts = Pick<RunOptions, 'operationId' | 'accountId'>;
/** `baseRevision` is null when the account has no profile yet. */
export type PublishProfileInput = { text: ProfileText; published: boolean; baseRevision: number | null };

export type SetSearchTermsError = CommandError<Invalid | NotFound | StaleRevision<TrainerProfile>>;
export type InquiryCommandError = CommandError<Invalid | NotFound>;
export type AcceptInvitationError = CommandError<
  | Invalid
  | NotFound
  | { kind: 'invitation_invalid' }
  | { kind: 'invitation_expired' }
  | { kind: 'own_invitation' }
  | { kind: 'already_connected' }
  | { kind: 'rate_limited' }
>;
export type InquiryResult = { inquiryId: Uuid; status: InquiryStatus };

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

/** Search and its terms (Tasks 500 and 501, F-077). Kept apart from the profile port, which its screens take. */
export interface SearchData {
  /** Published profiles; an empty filter matches every profile, a filled one the whole text without case. */
  searchTrainers(filters: SearchTerms): Promise<Result<FoundProfile[], DiscoveryReadError>>;
  /** The terms of the signed-in account's own profile; empty when there is no profile. */
  getOwnSearchTerms(input: { accountId: AccountId }): Promise<Result<SearchTerms, DiscoveryReadError>>;
  /** Saves the terms of the own profile; the answer is the profile with its new revision. */
  setSearchTerms(
    input: SearchTerms & { baseRevision: number },
    opts: DiscoveryCommandOpts,
  ): Promise<Result<TrainerProfile, SetSearchTermsError>>;
}

/** Inquiries (Tasks 502 to 504, F-078). Kept apart from the profile port, which its screens take. */
export interface InquiryData {
  /** The signed-in account's inquiries, sent and received, newest first. */
  listInquiries(): Promise<Result<Inquiry[], DiscoveryReadError>>;
  sendInquiry(
    input: { profileId: Uuid; message: string },
    opts: DiscoveryCommandOpts,
  ): Promise<Result<InquiryResult, InquiryCommandError>>;
  declineInquiry(
    input: { inquiryId: Uuid },
    opts: DiscoveryCommandOpts,
  ): Promise<Result<InquiryResult, InquiryCommandError>>;
  /**
   * The trainer blocks the person who sent the inquiry, in any status (Task 1046). Their inquiries leave the trainer's
   * list and later ones are refused; it is undone with `unblock` of the social domain.
   */
  blockInquirer(
    input: { inquiryId: Uuid },
    opts: DiscoveryCommandOpts,
  ): Promise<Result<{ inquiryId: Uuid }, InquiryCommandError>>;
  /** The trainer accepts: an invitation is made that only the inquirer can accept. `label` is the trainer's own. */
  acceptInquiry(
    input: { inquiryId: Uuid; label: string },
    opts: DiscoveryCommandOpts,
  ): Promise<Result<InquiryResult, InquiryCommandError>>;
  /** The inquirer accepts that invitation, choosing what to share (no default, BR-027). */
  acceptInvitation(
    input: { inquiryId: Uuid; shareWorkouts: boolean; shareNutrition: boolean },
    opts: DiscoveryCommandOpts,
  ): Promise<Result<{ relationshipId: Uuid }, AcceptInvitationError>>;
}

const TEXT_COLUMNS = 'profile_id, name, description, services, conditions, availability';
type TextRow = ProfileText & { profile_id: string };
type OwnRow = TextRow & { published: boolean; revision: number; updated_at: string };

type InquiryRow = {
  id: string;
  profile_id: string | null;
  sent: boolean;
  message: string;
  status: InquiryStatus;
  created_at: string;
  invitation: InquiryInvitation | null;
};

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

export const searchData: SearchData = {
  async searchTrainers({ format, area }) {
    const outcome = await callFunction('discovery_search_trainers', { p_format: format, p_area: area });
    if (outcome.kind !== 'answer') return err(readError(outcome));
    const body = outcome.body as { ok?: boolean; value?: FoundProfile[] } | null;
    return body?.ok === true && Array.isArray(body.value) ? ok(body.value) : err({ kind: 'unconfirmed' });
  },

  async getOwnSearchTerms({ accountId }) {
    const rows = await query<SearchTerms>('discovery_trainer_profiles', 'format, area', { account_id: accountId });
    if (!rows.ok) return err(readError(rows.error));
    const row = rows.value[0];
    return ok({ format: row?.format ?? '', area: row?.area ?? '' });
  },

  setSearchTerms({ format, area, baseRevision }, opts) {
    return retryCommand<TrainerProfile, Invalid | NotFound | StaleRevision<TrainerProfile>>(
      'discovery_set_search_terms',
      { p_format: format, p_area: area, p_base_revision: baseRevision },
      opts.operationId,
    );
  },
};

export const inquiryData: InquiryData = {
  async listInquiries() {
    const rows = await query<InquiryRow>(
      'discovery_my_inquiries',
      'id, profile_id, sent, message, status, created_at, invitation',
      {},
    );
    if (!rows.ok) return err(readError(rows.error));
    return ok(
      rows.value
        .map((row) => ({
          id: row.id as Uuid,
          profileId: row.profile_id as Uuid | null,
          sent: row.sent,
          message: row.message,
          status: row.status,
          createdAt: row.created_at as Instant,
          invitation: row.invitation,
        }))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    );
  },

  sendInquiry({ profileId, message }, opts) {
    return retryCommand<InquiryResult, Invalid | NotFound>(
      'discovery_send_inquiry',
      { p_profile_id: profileId, p_message: message },
      opts.operationId,
    );
  },

  declineInquiry({ inquiryId }, opts) {
    return retryCommand<InquiryResult, Invalid | NotFound>(
      'discovery_decline_inquiry',
      { p_inquiry_id: inquiryId },
      opts.operationId,
    );
  },

  blockInquirer({ inquiryId }, opts) {
    return retryCommand<{ inquiryId: Uuid }, Invalid | NotFound>(
      'discovery_block_inquirer',
      { p_inquiry_id: inquiryId },
      opts.operationId,
    );
  },

  acceptInquiry({ inquiryId, label }, opts) {
    return retryCommand<InquiryResult, Invalid | NotFound>(
      'discovery_accept_inquiry',
      { p_inquiry_id: inquiryId, p_label: label },
      opts.operationId,
    );
  },

  acceptInvitation({ inquiryId, shareWorkouts, shareNutrition }, opts) {
    return retryCommand(
      'discovery_accept_invitation',
      { p_inquiry_id: inquiryId, p_share_workouts: shareWorkouts, p_share_nutrition: shareNutrition },
      opts.operationId,
    ) as Promise<Result<{ relationshipId: Uuid }, AcceptInvitationError>>;
  },
};

export * from './community.ts';
