// The workout draft on the device (C-ST-04..C-ST-07, C-ST-25; D-315, D-316, BR-021): pure operations over the record
// that `strength/data` writes through the platform draft store. Positions stay 1..n in saved order; a set id is never
// reused; sets keep the unit they were saved with. `parseDraft` is the integrity check on load (F-019 validation): a
// record it cannot read is reported as unreadable and kept, never repaired.
import { isDecimal } from '@reps/shared/decimal';
import { parseUuid, type AccountId, type OperationId, type Uuid } from '@reps/shared/ids';
import {
  civilDateAt,
  isIanaZone,
  parseCivilDate,
  type CivilDate,
  type IanaZone,
  type Instant,
} from '@reps/shared/time';
import type { DraftSet, SetExtras, WorkoutDraft } from './types.ts';
import type { ValidSet } from './set.ts';

/** C-ST-04: a new draft; the session date is the device's local date at start (BR-045, D-334). */
export function newDraft(input: { accountId: AccountId; sessionId: Uuid; now: Instant; zone: IanaZone }): WorkoutDraft {
  return {
    accountId: input.accountId,
    schemaVersion: 1,
    sessionId: input.sessionId,
    sessionDate: civilDateAt(input.now, input.zone),
    entryZone: input.zone,
    startedAt: input.now,
    status: 'in_progress',
    finishOperationId: null,
    sets: [],
    restTimerRun: null,
  };
}

export function addSet(
  draft: WorkoutDraft,
  set: ValidSet & SetExtras & { id: Uuid; exerciseId: Uuid; exerciseName: string; savedAt: Instant },
): WorkoutDraft {
  const next: DraftSet = { ...set, position: draft.sets.length + 1 };
  return { ...draft, sets: [...draft.sets, next] };
}

/** The draft with one set replaced by `change` of it; every other set is kept as it is. */
function updateSet(draft: WorkoutDraft, setId: Uuid, change: (set: DraftSet) => DraftSet): WorkoutDraft {
  return { ...draft, sets: draft.sets.map((s) => (s.id === setId ? change(s) : s)) };
}

export function editSet(draft: WorkoutDraft, setId: Uuid, values: ValidSet): WorkoutDraft {
  return updateSet(draft, setId, (s) => ({ ...s, ...values }));
}

/** Task 239: marks or unmarks a set as a warm-up; the key is removed when unmarked (a draft stays as an older one reads). */
export function setWarmup(draft: WorkoutDraft, setId: Uuid, isWarmup: boolean): WorkoutDraft {
  return updateSet(draft, setId, (s) => {
    const next: DraftSet = { ...s };
    if (isWarmup) next.isWarmup = true;
    else delete next.isWarmup;
    return next;
  });
}

/** Task 242: sets or clears the perceived effort of a set (RPE 1 to 10, validated by `validateEffort`); the key is removed when cleared. */
export function setEffort(draft: WorkoutDraft, setId: Uuid, effort: number | null): WorkoutDraft {
  return updateSet(draft, setId, (s) => {
    const next: DraftSet = { ...s };
    if (effort === null) delete next.effort;
    else next.effort = effort;
    return next;
  });
}

export function deleteSet(draft: WorkoutDraft, setId: Uuid): WorkoutDraft {
  return {
    ...draft,
    sets: draft.sets.filter((s) => s.id !== setId).map((s, index) => ({ ...s, position: index + 1 })),
  };
}

/** Undo of a deleted set (D-342): back at its former position. */
export function restoreSet(draft: WorkoutDraft, set: DraftSet): WorkoutDraft {
  const sets = [...draft.sets];
  sets.splice(Math.min(set.position - 1, sets.length), 0, set);
  return { ...draft, sets: sets.map((s, index) => ({ ...s, position: index + 1 })) };
}

/** The exercises of the draft in order of their first set (SCR-021 blocks). */
export function exerciseOrder(draft: WorkoutDraft): { exerciseId: Uuid; exerciseName: string }[] {
  const seen = new Map<Uuid, string>();
  for (const s of draft.sets) if (!seen.has(s.exerciseId)) seen.set(s.exerciseId, s.exerciseName);
  return [...seen].map(([exerciseId, exerciseName]) => ({ exerciseId, exerciseName }));
}

/** The payload of C-ST-08 (strength_finish_session): sets in order, nothing device-only. */
export function finishPayload(draft: WorkoutDraft): Record<string, unknown> {
  return {
    id: draft.sessionId,
    sessionDate: draft.sessionDate,
    entryZone: draft.entryZone,
    sets: draft.sets.map((s) => ({
      id: s.id,
      exerciseId: s.exerciseId,
      position: s.position,
      loadValue: s.loadValue,
      loadUnit: s.loadUnit,
      reps: s.reps,
      // Sent only when set: an absent key means none / not a warm-up on finish (strength_finish_session).
      ...(s.groupId === undefined ? {} : { groupId: s.groupId }),
      ...(s.isWarmup === true ? { isWarmup: true } : {}),
      // Task 242: sent only when rated; an absent key means no rating on finish (strength_finish_session).
      ...(s.effort === undefined ? {} : { effort: s.effort }),
    })),
  };
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const isString = (v: unknown): v is string => typeof v === 'string';
const isPositiveInt = (v: unknown): v is number => Number.isSafeInteger(v) && (v as number) >= 1;

function parseSet(raw: unknown, index: number): DraftSet | null {
  if (!isRecord(raw)) return null;
  const { id, exerciseId, exerciseName, position, loadValue, loadUnit, reps, savedAt, groupId, isWarmup, effort } = raw;
  if (!isString(id) || !isString(exerciseId) || !isString(exerciseName) || !isString(savedAt)) return null;
  if (position !== index + 1 || !isPositiveInt(reps)) return null;
  if (!isString(loadValue) || !isDecimal(loadValue) || loadValue.startsWith('-')) return null;
  if (loadUnit !== 'kg' && loadUnit !== 'lb') return null;
  // Fields added after version 1 (Tasks 236, 239, 242): absent reads as unset; a present value must be well formed.
  if (groupId !== undefined && (!isString(groupId) || !parseUuid(groupId).ok)) return null;
  if (isWarmup !== undefined && typeof isWarmup !== 'boolean') return null;
  if (effort !== undefined && !(Number.isSafeInteger(effort) && (effort as number) >= 1 && (effort as number) <= 10)) {
    return null;
  }
  return {
    id: id as Uuid,
    exerciseId: exerciseId as Uuid,
    exerciseName,
    position,
    loadValue,
    loadUnit,
    reps,
    savedAt: savedAt as Instant,
    ...(groupId === undefined ? {} : { groupId: groupId as Uuid }),
    ...(isWarmup === undefined ? {} : { isWarmup }),
    ...(effort === undefined ? {} : { effort: effort as number }),
  };
}

/** F-019 validation: the stored record read back exactly, or null (unreadable, kept on the device). */
export function parseDraft(raw: Record<string, unknown>): WorkoutDraft | null {
  const { accountId, schemaVersion, sessionId, sessionDate, entryZone, startedAt, status, finishOperationId } = raw;
  if (schemaVersion !== 1 || !isString(accountId) || !isString(sessionId) || !isString(startedAt)) return null;
  if (!isString(sessionDate) || !parseCivilDate(sessionDate).ok) return null;
  if (!isString(entryZone) || !isIanaZone(entryZone)) return null;
  if (status !== 'in_progress' && status !== 'unconfirmed') return null;
  if (finishOperationId !== null && !isString(finishOperationId)) return null;
  if (!Array.isArray(raw.sets)) return null;
  const sets: DraftSet[] = [];
  for (const [index, item] of raw.sets.entries()) {
    const set = parseSet(item, index);
    if (!set) return null;
    sets.push(set);
  }
  if (new Set(sets.map((s) => s.id)).size !== sets.length) return null;
  const run = raw.restTimerRun;
  let restTimerRun: WorkoutDraft['restTimerRun'] = null;
  if (run !== null && run !== undefined) {
    if (
      !isRecord(run) ||
      !isString(run.exerciseId) ||
      !isString(run.startedAt) ||
      !isPositiveInt(run.durationSeconds)
    ) {
      return null;
    }
    restTimerRun = {
      exerciseId: run.exerciseId as Uuid,
      startedAt: run.startedAt as Instant,
      durationSeconds: run.durationSeconds,
    };
  }
  return {
    accountId: accountId as AccountId,
    schemaVersion: 1,
    sessionId: sessionId as Uuid,
    sessionDate: sessionDate as CivilDate,
    entryZone,
    startedAt: startedAt as Instant,
    status,
    finishOperationId: finishOperationId as OperationId | null,
    sets,
    restTimerRun,
  };
}
