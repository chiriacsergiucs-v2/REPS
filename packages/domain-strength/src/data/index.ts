// strength data: the server surface plus the same-device workout draft (C-ST-04..C-ST-08, C-ST-11, C-ST-25; ADR-010,
// D-315..D-317, D-426). The draft lives in the platform draft store, read back through `parseDraft` (F-019 validation).
// Finishing (C-ST-08) assigns the finish operation id and stores it in the draft before sending, so a lost answer is
// retried with the same id (BR-019); the draft is removed only after the server confirms (or answers
// `already_confirmed`, D-426). Offline finishing is not built: offline refuses and keeps the draft (D-317). An
// `unauthenticated` answer freezes the draft the same way but is its own outcome, so the screen can ask the person to
// sign in again (SM-3 rows 18-19, D-486).
import { draftStore, type DraftStoreError, type StorageUnavailable } from '@reps/device';
import { newOperationId, newUuid, type CommandError } from '@reps/backend';
import type { AccountId, OperationId, Uuid } from '@reps/shared/ids';
import { logUnexpected } from '@reps/shared/logger';
import { err, type Result } from '@reps/shared/result';
import type { IanaZone, Instant } from '@reps/shared/time';
import { finishPayload, newDraft, parseDraft, selectResumeSet } from '../model/index.ts';
import type { DraftError, DraftRoutine, ResumePrefill, StrengthError, WorkoutDraft } from '../model/types.ts';
import type { ActivityServer } from './activity.ts';
import { backendServer, type StrengthServer } from './server.ts';

export type { CommandOptions, FinishAnswer, ReadError, ReassignAnswer, RevisedSet, StrengthServer } from './server.ts';
export { backendEquipmentTags, backendServer, type EquipmentTagServer } from './server.ts';
export type { ActivityServer } from './activity.ts';
export { readPreviousSet, readPreviousSets, type PreviousSetValues } from './previous-set.ts';

let activityServer: Promise<ActivityServer> | null = null;
/** The backend activity adapter, loaded on first use so it stays out of the start chunk (D-481, Task 88). */
export function loadActivityServer(onFailed?: (forget: () => void) => void): Promise<ActivityServer> {
  return (activityServer ??= import('./activity.ts').then(
    (m) => m.backendActivityServer,
    (error: unknown) => {
      // Kept until the caller forgets it: dropped at once, each replay of a render would load again.
      onFailed?.(() => {
        activityServer = null;
      });
      throw error;
    },
  ));
}
export { strengthTrainerReads, type StrengthTrainerReads } from './trainer.ts';

/** The device draft store as strength uses it (production: the platform's IndexedDB store). */
export interface DraftPort {
  get(accountId: AccountId): Promise<Result<WorkoutDraft | null, DraftStoreError>>;
  put(draft: WorkoutDraft): Promise<Result<WorkoutDraft, StorageUnavailable>>;
  remove(accountId: AccountId): Promise<Result<null, StorageUnavailable>>;
}

export const deviceDrafts: DraftPort = {
  get: (accountId) => draftStore.get<WorkoutDraft>(accountId, parseDraft),
  put: (draft) => draftStore.put(draft),
  remove: (accountId) => draftStore.remove(accountId),
};

export type FinishOutcome =
  /** The draft was finished, discarded or replaced elsewhere (another tab): nothing was sent; the screen re-reads. */
  | { kind: 'superseded' }
  | { kind: 'finished'; sessionId: Uuid }
  /** D-426: the session was confirmed under another operation id; the draft is cleared. */
  | { kind: 'already_confirmed'; sessionId: Uuid }
  /** D-317: nothing was sent; the draft is unchanged. */
  | { kind: 'offline' }
  /** No definitive answer: the draft is frozen with its finish id (UIAC-SCR021 unconfirmed state). */
  | { kind: 'unconfirmed'; draft: WorkoutDraft }
  /**
   * D-486: the server answered that the session ended. The draft is frozen with its finish id exactly as for
   * `unconfirmed` (Retry only, D-475); the person signs in again and Retry sends the same id (SM-3 rows 18-19).
   */
  | { kind: 'unauthenticated'; draft: WorkoutDraft }
  /** A definitive refusal: the draft is kept, editable, with no finish id. */
  | { kind: 'rejected'; error: CommandError<StrengthError>; draft: WorkoutDraft }
  | { kind: 'storage_unavailable' };

/** A finish of this session is being sent: its draft takes no other write, which would not be in what was sent. */
export type FinishInFlight = { kind: 'finish_in_flight' };

export interface StrengthData extends StrengthServer {
  /** C-ST-25 recoverDraft: the account's draft, null when none; an unreadable record is reported and kept. */
  loadDraft(accountId: AccountId): Promise<Result<WorkoutDraft | null, DraftError>>;
  /** C-ST-04: refuses while a draft exists (one draft per account, D-315). */
  startDraft(input: {
    accountId: AccountId;
    now: Instant;
    zone: IanaZone;
    /** The routine the workout follows (F-010); absent for a free workout. */
    routine?: DraftRoutine | undefined;
  }): Promise<Result<WorkoutDraft, DraftError>>;
  /** C-ST-05..C-ST-07: a full replace of the draft, durable before it resolves (T-082). */
  saveDraft(draft: WorkoutDraft): Promise<Result<WorkoutDraft, StorageUnavailable | FinishInFlight>>;
  /** Explicit discard; refused while a finish is in flight or unconfirmed (the session may already be saved). */
  discardDraft(draft: WorkoutDraft): Promise<Result<null, StorageUnavailable | { kind: 'unconfirmed' }>>;
  /** C-ST-11: (a) this draft, (b) the most recent confirmed session, (c) empty. Offline falls back to (a) or empty. */
  resumePrefill(exerciseId: Uuid, draft: WorkoutDraft): Promise<ResumePrefill>;
  /** C-ST-08 with the retry rule above. `online` is the device's connection state. */
  finishDraft(draft: WorkoutDraft, input: { now: Instant; online: boolean }): Promise<FinishOutcome>;
}

export function createStrengthData(
  server: StrengthServer,
  drafts: DraftPort,
  makeOperationId: () => OperationId = newOperationId,
  /** The workout session id source (Task 748): the backend's shared id source, which may throw without secure random. */
  makeSessionId: () => string = newUuid,
): StrengthData {
  const finishing = new Set<Uuid>();
  const data: StrengthData = {
    ...server,
    async loadDraft(accountId) {
      const found = await drafts.get(accountId);
      return found.ok ? found : err(found.error);
    },
    async startDraft({ accountId, now, zone, routine }) {
      const found = await drafts.get(accountId);
      if (!found.ok) return err(found.error);
      if (found.value) return err({ kind: 'session_active', draft: found.value });
      let sessionId: Uuid;
      try {
        sessionId = makeSessionId() as Uuid;
      } catch {
        // No secure random source (the phone's runtime may lack one): nothing is stored; the screen says so.
        logUnexpected({ source: 'strength.startDraft', code: 'id_unavailable' });
        return err({ kind: 'id_unavailable' });
      }
      const draft = newDraft({ accountId, sessionId, now, zone, routine });
      const stored = await drafts.put(draft);
      return stored.ok ? stored : err(stored.error);
    },
    async saveDraft(draft) {
      return finishing.has(draft.sessionId) ? err({ kind: 'finish_in_flight' }) : drafts.put(draft);
    },
    async discardDraft(draft) {
      const sent = draft.status === 'unconfirmed' || draft.finishOperationId !== null;
      if (sent || finishing.has(draft.sessionId)) return err({ kind: 'unconfirmed' });
      return drafts.remove(draft.accountId);
    },
    async resumePrefill(exerciseId, draft) {
      const own = selectResumeSet(exerciseId, draft, null);
      if (own) return own;
      const previous = await server.resumeSet(exerciseId);
      return selectResumeSet(exerciseId, draft, previous.ok ? previous.value : null);
    },
    async finishDraft(draft, { now, online }) {
      if (!online && draft.finishOperationId === null) return { kind: 'offline' };
      // A stale copy of a draft that is gone or was replaced is neither written back nor sent.
      if (draft.finishOperationId === null) {
        const found = await drafts.get(draft.accountId);
        if (!found.ok) return { kind: 'storage_unavailable' };
        if (found.value?.sessionId !== draft.sessionId) return { kind: 'superseded' };
      }
      const operationId = draft.finishOperationId ?? makeOperationId();
      // Stored as unconfirmed before it is sent: a relaunch while the answer is out opens a frozen draft, never one that
      // takes sets the send does not hold.
      const finishedAt = draft.finishOperationId === null ? now : (draft.finishedAt ?? now);
      const sending: WorkoutDraft = { ...draft, status: 'unconfirmed', finishOperationId: operationId, finishedAt };
      if (draft.finishOperationId === null) {
        const stored = await drafts.put(sending);
        if (!stored.ok) return { kind: 'storage_unavailable' };
      }
      const elapsedMs = Math.max(0, Date.parse(finishedAt) - Date.parse(draft.startedAt));
      const payload = { ...finishPayload(draft), elapsedMs };
      const answer = await server.finishSession(payload, { operationId, accountId: draft.accountId });
      if (answer.ok) {
        await removeSame(draft);
        return { kind: 'finished', sessionId: answer.value.sessionId };
      }
      const error = answer.error;
      switch (error.kind) {
        case 'already_confirmed':
          await removeSame(draft);
          return { kind: 'already_confirmed', sessionId: error.sessionId };
        case 'offline':
          if (draft.finishOperationId === null) {
            // Not sent (the connection dropped between the check and the send): back to an editable draft.
            await putSame(draft);
            return { kind: 'offline' };
          }
          return freeze(sending);
        case 'unconfirmed':
          return freeze(sending);
        case 'unauthenticated':
          return { kind: 'unauthenticated', draft: await freezeDraft(sending) };
        case 'storage_unavailable':
          await putSame(draft);
          return { kind: 'storage_unavailable' };
        default: {
          const editable: WorkoutDraft = { ...draft, status: 'in_progress', finishOperationId: null };
          await putSame(editable);
          return { kind: 'rejected', error, draft: editable };
        }
      }
    },
  };
  return {
    ...data,
    async finishDraft(draft, input) {
      finishing.add(draft.sessionId);
      try {
        return await data.finishDraft(draft, input);
      } finally {
        finishing.delete(draft.sessionId);
      }
    },
  };

  async function freezeDraft(sending: WorkoutDraft): Promise<WorkoutDraft> {
    await putSame(sending);
    return sending;
  }

  // An answer can arrive after another call finished this draft and a newer workout was started: every write re-reads
  // the stored draft and acts only on the same session.
  async function isStored(draft: WorkoutDraft): Promise<boolean> {
    const found = await drafts.get(draft.accountId);
    return found.ok && found.value?.sessionId === draft.sessionId;
  }

  async function putSame(draft: WorkoutDraft): Promise<void> {
    if (await isStored(draft)) await drafts.put(draft);
  }

  async function removeSame(draft: WorkoutDraft): Promise<void> {
    if (await isStored(draft)) await drafts.remove(draft.accountId);
  }

  async function freeze(sending: WorkoutDraft): Promise<FinishOutcome> {
    return { kind: 'unconfirmed', draft: await freezeDraft(sending) };
  }
}

export const strengthData: StrengthData = createStrengthData(backendServer, deviceDrafts);
