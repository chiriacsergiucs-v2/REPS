// coaching types (contracts.md §2.6; F-022, F-068, F-069, F-090). Deviations from §2.6, reported: `PreparationNote`
// carries `hidden` (the unpin answer, D-348); `CoachingError` adds `Invalid<'baseRevision'>` (D-431).
import type { Denied, Invalid, NotFound, StaleRevision } from '../../../shared/errors.ts';
import type { AccountId, Uuid } from '../../../shared/ids.ts';
import type { CivilDate, Instant } from '../../../shared/time.ts';
import type { PerformedSet } from '../../strength/index.ts';

export type SessionNote = {
  id: Uuid;
  sessionId: Uuid;
  trainerId: AccountId;
  authorName: string | null;
  authorEmail: string;
  body: string;
  reviewedRevision: number;
  sessionRevision: number;
  /** BR-029, the server's value (RV2-026): the device never recomputes it. */
  workoutChangedAfterNote: boolean;
  firstPublishedAt: Instant;
  editedAt: Instant | null;
  revision: number;
};

/** C-CH-13 (D-463): trainer notes of one session the client has not yet seen; only sessions with a count of 1 or more. */
export type UnreadNoteCount = { sessionId: Uuid; unreadCount: number };

export type SessionComment = {
  id: Uuid;
  sessionId: Uuid;
  clientId: AccountId;
  body: string;
  createdAt: Instant;
  editedAt: Instant | null;
  deletedAt: Instant | null;
  revision: number;
};

export type PreparationNote = {
  relationshipId: Uuid;
  body: string;
  updatedAt: Instant;
  revision: number;
  hidden: boolean;
};

export type CoachingError =
  | Denied
  | NotFound
  | Invalid<'body' | 'reviewedRevision' | 'baseRevision'>
  | StaleRevision<unknown>;

/** C-CH-12: per exercise, the previous readable session that contains it, or null. */
export type ComparisonSets = Record<string, { sessionDate: CivilDate; sets: PerformedSet[] } | null>;
