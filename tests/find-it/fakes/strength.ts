// In-memory strength `data/` fake (ui-tests.md §2 rule 1): the server part is a map per table with the same answers
// as the SQL functions (revision checks, D-426 already_confirmed, D-347 delete_session_instead); the device draft
// part is an in-memory draft port, and the real `createStrengthData` logic runs on top (finish, retry, prefill).
import { exerciseRecords } from '@reps/domain-strength';
import {
  createStrengthData,
  findSameName,
  type StrengthData,
  type StrengthServer,
} from '../../../apps/web/src/domains/strength/index.ts';
import type {
  CalendarDay,
  Equipment,
  Exercise,
  PerformedSet,
  Reminder,
  RestTimer,
  WorkoutDraft,
  WorkoutSession,
} from '../../../apps/web/src/domains/strength/index.ts';
import type { DraftPort } from '../../../apps/web/src/domains/strength/index.ts';
import type { Decimal } from '@reps/shared/decimal';
import type { AccountId, OperationId, Uuid } from '@reps/shared/ids';
import { err, ok } from '@reps/shared/result';
import type { CivilDate, Instant } from '@reps/shared/time';

export type FinishFault = 'offline' | 'unconfirmed' | 'lose_answer' | 'unauthenticated' | 'consent_required' | null;

export type FakeStrength = StrengthData & {
  exercises: Exercise[];
  sessions: Map<Uuid, WorkoutSession & { operationId: OperationId | null }>;
  draft: WorkoutDraft | null;
  /** The next finish call fails this way (`lose_answer`: the server commits, the answer is lost). */
  finishFault: FinishFault;
  finishCalls: { operationId: OperationId; payload: Record<string, unknown> }[];
  reminderList: Reminder[];
  timerList: RestTimer[];
  saved: Equipment | null;
  seedExercise(name: string): Exercise;
  seedSession(input: {
    date: string;
    sets: { exercise: Exercise; load: string; unit: 'kg' | 'lb'; reps: number }[];
    confirmedAt?: string;
  }): WorkoutSession;
};

let counter = 0;
const id = (): Uuid => `00000000-0000-4000-8000-${String(++counter).padStart(12, '0')}` as Uuid;

export function fakeStrength(accountId: AccountId = '0b6a1e1c-6d1f-4b8e-9a51-3f3c1a2b4c5d' as AccountId): FakeStrength {
  const exercises: Exercise[] = [];
  const sessions = new Map<Uuid, WorkoutSession & { operationId: OperationId | null }>();
  const state = {
    draft: null as WorkoutDraft | null,
    finishFault: null as FinishFault,
    finishCalls: [] as { operationId: OperationId; payload: Record<string, unknown> }[],
    reminderList: [] as Reminder[],
    timerList: [] as RestTimer[],
    saved: null as Equipment | null,
  };
  const nameOf = (exerciseId: Uuid) => exercises.find((e) => e.id === exerciseId)?.name ?? '';
  const live = () => [...sessions.values()].filter((s) => s.deletedAt === null);
  const plain = (s: WorkoutSession & { operationId?: unknown }): WorkoutSession => {
    const { operationId: _drop, ...rest } = s;
    void _drop;
    return { ...rest, sets: rest.sets.map((x) => ({ ...x, exerciseName: nameOf(x.exerciseId) })) };
  };

  const server: StrengthServer = {
    listExercises: async () => ok([...exercises]),
    async createExercise(name) {
      const same = findSameName(name, exercises);
      if (same) return ok({ exercise: same, created: false });
      const exercise = { id: id(), name: name.normalize('NFC').trim(), revision: 1 };
      exercises.push(exercise);
      return ok({ exercise, created: true });
    },
    async renameExercise({ exerciseId, baseRevision, name }) {
      const found = exercises.find((e) => e.id === exerciseId);
      if (!found) return err({ kind: 'not_found' });
      if (found.revision !== baseRevision) return err({ kind: 'invalid', field: 'baseRevision', code: 'stale' });
      const other = findSameName(name, exercises);
      if (other && other.id !== exerciseId) return err({ kind: 'invalid', field: 'name', code: 'name_taken' });
      found.name = name.trim();
      found.revision += 1;
      return ok({ ...found });
    },
    async finishSession(payload, { operationId }) {
      state.finishCalls.push({ operationId, payload });
      const fault = state.finishFault;
      state.finishFault = null;
      if (fault === 'offline') return err({ kind: 'offline' });
      if (fault === 'unconfirmed') return err({ kind: 'unconfirmed' });
      if (fault === 'unauthenticated') return err({ kind: 'unauthenticated' });
      if (fault === 'consent_required') return err({ kind: 'consent_required' });
      const sessionId = payload.id as Uuid;
      const existing = sessions.get(sessionId);
      if (existing) {
        return existing.operationId === operationId
          ? ok({
              sessionId,
              revision: existing.revision,
              confirmedAt: existing.confirmedAt,
              setCount: existing.sets.length,
            })
          : err({ kind: 'already_confirmed', sessionId, revision: existing.revision });
      }
      const sets = payload.sets as Omit<PerformedSet, 'exerciseName' | 'excludedFromComparison'>[];
      if (sets.length === 0) return err({ kind: 'invalid', field: 'sets', code: 'empty_session' });
      const confirmedAt = new Date().toISOString() as Instant;
      sessions.set(sessionId, {
        id: sessionId,
        clientId: accountId,
        sessionDate: payload.sessionDate as CivilDate,
        source: 'logged',
        confirmedAt,
        revision: 1,
        deletedAt: null,
        sets: sets.map((s) => ({ ...s, exerciseName: nameOf(s.exerciseId), excludedFromComparison: false })),
        operationId,
      });
      if (fault === 'lose_answer') return err({ kind: 'unconfirmed' });
      return ok({ sessionId, revision: 1, confirmedAt, setCount: sets.length });
    },
    async resumeSet(exerciseId) {
      const candidates = live()
        .filter((s) => s.sets.some((x) => x.exerciseId === exerciseId))
        .sort((a, b) =>
          a.sessionDate === b.sessionDate
            ? b.confirmedAt.localeCompare(a.confirmedAt)
            : b.sessionDate.localeCompare(a.sessionDate),
        );
      const session = candidates[0];
      if (!session) return ok(null);
      const set = session.sets.filter((x) => x.exerciseId === exerciseId).sort((a, b) => b.position - a.position)[0];
      if (!set) return ok(null);
      return ok({
        sessionId: session.id,
        sessionDate: session.sessionDate,
        loadValue: set.loadValue,
        loadUnit: set.loadUnit,
        reps: set.reps,
      });
    },
    async listSessions(from, to) {
      return ok(
        live()
          .filter((s) => (from === null || s.sessionDate >= from) && (to === null || s.sessionDate <= to))
          .sort((a, b) => b.sessionDate.localeCompare(a.sessionDate))
          .map(plain),
      );
    },
    async listExerciseSessions(exerciseId, limit) {
      // As strength_list_exercise_sessions: the sessions that hold the exercise, with only its sets, newest first.
      const found = live()
        .filter((s) => s.sets.some((x) => x.exerciseId === exerciseId))
        .sort((a, b) => b.sessionDate.localeCompare(a.sessionDate))
        .map(plain)
        .map((s) => ({ ...s, sets: s.sets.filter((x) => x.exerciseId === exerciseId) }));
      return ok(limit === undefined ? found : found.slice(0, limit));
    },
    async listRecentRecords(count) {
      // As strength_recent_records: the most recently trained exercises that have a heaviest load.
      const all = live()
        .sort((a, b) => b.sessionDate.localeCompare(a.sessionDate))
        .map(plain);
      const ids = [...new Set(all.flatMap((s) => s.sets.map((x) => x.exerciseId)))];
      return ok(
        ids
          .flatMap((id) => {
            const best = exerciseRecords({ exerciseId: id, sessions: all }).heaviest;
            return best ? [{ id, best }] : [];
          })
          .slice(0, count),
      );
    },
    async getSession(sessionId) {
      const found = sessions.get(sessionId);
      return found && found.deletedAt === null ? ok(plain(found)) : err({ kind: 'not_found' });
    },
    async reviseSession({ sessionId, baseRevision, sessionDate, sets }) {
      const found = sessions.get(sessionId);
      if (!found || found.deletedAt !== null) return err({ kind: 'not_found' });
      if (found.revision !== baseRevision) {
        return err({ kind: 'stale_revision', currentRevision: found.revision, current: plain(found) });
      }
      if (sets.length === 0) return err({ kind: 'invalid', field: 'sets', code: 'delete_session_instead' });
      found.sessionDate = sessionDate;
      found.sets = sets.map((s) => ({ ...s, exerciseName: nameOf(s.exerciseId), excludedFromComparison: false }));
      found.revision += 1;
      return ok(plain(found));
    },
    async setSessionDeleted({ sessionId, baseRevision, deleted }) {
      const found = sessions.get(sessionId);
      if (!found) return err({ kind: 'not_found' });
      if (found.revision !== baseRevision) {
        return err({ kind: 'stale_revision', currentRevision: found.revision, current: plain(found) });
      }
      found.deletedAt = deleted ? (new Date().toISOString() as Instant) : null;
      found.revision += 1;
      return ok(plain(found));
    },
    async calendarDays() {
      const counts = new Map<CivilDate, number>();
      for (const s of live()) counts.set(s.sessionDate, (counts.get(s.sessionDate) ?? 0) + 1);
      return ok([...counts].map(([date, sessionCount]): CalendarDay => ({ date, sessionCount })));
    },
    restTimers: async () => ok([...state.timerList]),
    async setRestTimer({ exerciseId, baseRevision, enabled, durationSeconds }) {
      const found = state.timerList.find((x) => x.exerciseId === exerciseId);
      if ((found?.revision ?? 0) !== baseRevision)
        return err({ kind: 'invalid', field: 'baseRevision', code: 'stale' });
      if (enabled && !durationSeconds) return err({ kind: 'invalid', field: 'sets', code: 'duration_required' });
      const next: RestTimer = { exerciseId, enabled, durationSeconds, revision: baseRevision + 1 };
      state.timerList = [...state.timerList.filter((x) => x.exerciseId !== exerciseId), next];
      return ok(next);
    },
    equipment: async () => ok(state.saved),
    async saveEquipment({ baseRevision, equipment }) {
      if ((state.saved?.revision ?? 0) !== baseRevision)
        return err({ kind: 'invalid', field: 'baseRevision', code: 'stale' });
      state.saved = { ...equipment, revision: baseRevision + 1 };
      return ok(state.saved);
    },
    reminders: async () => ok([...state.reminderList]),
    async saveReminder({ exerciseId, baseRevision, body }) {
      const found = state.reminderList.find((r) => r.exerciseId === exerciseId);
      if ((found?.revision ?? 0) !== baseRevision)
        return err({ kind: 'invalid', field: 'baseRevision', code: 'stale' });
      const next: Reminder = { exerciseId, body, revision: baseRevision + 1, deletedAt: null };
      state.reminderList = [...state.reminderList.filter((r) => r.exerciseId !== exerciseId), next];
      return ok(next);
    },
    async reassignSets({ setIds, exerciseId }) {
      let changedSetCount = 0;
      for (const session of live()) {
        const moved = session.sets.filter((x) => setIds.includes(x.id) && x.exerciseId !== exerciseId);
        if (moved.length === 0) continue;
        for (const x of moved) x.exerciseId = exerciseId;
        session.revision += 1;
        changedSetCount += moved.length;
      }
      return ok({ changedSetCount, sessionsWithNotes: [] });
    },
    async setReminderDeleted({ exerciseId, baseRevision, deleted }) {
      const found = state.reminderList.find((r) => r.exerciseId === exerciseId);
      if (!found) return err({ kind: 'not_found' });
      if (found.revision !== baseRevision) return err({ kind: 'invalid', field: 'baseRevision', code: 'stale' });
      const next: Reminder = {
        ...found,
        revision: found.revision + 1,
        deletedAt: deleted ? (new Date().toISOString() as Instant) : null,
      };
      state.reminderList = [...state.reminderList.filter((r) => r.exerciseId !== exerciseId), next];
      return ok(next);
    },
  };

  const drafts: DraftPort = {
    get: async (account) => ok(state.draft && state.draft.accountId === account ? state.draft : null),
    put: async (draft) => {
      state.draft = draft;
      return ok(draft);
    },
    remove: async () => {
      state.draft = null;
      return ok(null);
    },
  };

  let op = 0;
  const data = createStrengthData(
    server,
    drafts,
    () => `10000000-0000-4000-8000-${String(++op).padStart(12, '0')}` as OperationId,
  );
  const fake = Object.assign(data, {
    exercises,
    sessions,
    seedExercise(name: string) {
      const exercise = { id: id(), name, revision: 1 };
      exercises.push(exercise);
      return exercise;
    },
    seedSession(input: {
      date: string;
      sets: { exercise: Exercise; load: string; unit: 'kg' | 'lb'; reps: number }[];
      confirmedAt?: string;
    }) {
      const sessionId = id();
      const session = {
        id: sessionId,
        clientId: accountId,
        sessionDate: input.date as CivilDate,
        source: 'logged' as const,
        confirmedAt: (input.confirmedAt ?? `${input.date}T09:00:00.000Z`) as Instant,
        revision: 1,
        deletedAt: null,
        sets: input.sets.map((s, i) => ({
          id: id(),
          exerciseId: s.exercise.id,
          exerciseName: s.exercise.name,
          position: i + 1,
          loadValue: s.load as Decimal,
          loadUnit: s.unit,
          reps: s.reps,
          excludedFromComparison: false,
        })),
        operationId: null,
      };
      sessions.set(sessionId, session);
      return plain(session);
    },
  });
  return new Proxy(fake, {
    get(target, key, receiver) {
      if (key in state) return state[key as keyof typeof state];
      return Reflect.get(target, key, receiver) as unknown;
    },
    set(target, key, value) {
      if (key in state) {
        (state as Record<string, unknown>)[key as string] = value;
        return true;
      }
      return Reflect.set(target, key, value);
    },
  }) as FakeStrength;
}
