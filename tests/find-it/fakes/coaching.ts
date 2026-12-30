// In-memory coaching `data/` and trainer reads (ui-tests.md §2 rule 1): the same interfaces as production, answering
// as the server would for one trainer–client pair. `readable()` stands for private.can_read on workouts and
// `nutritionReadable()` for nutrition: when false, reads answer like a missing row (D-424) and writes answer `denied`.
// Every call is recorded with its name, arguments and operation id; `answer` overrides one command's next answer and
// `gate` holds a publish unanswered (a slow publish).
import type {
  CoachingData,
  PreparationNote,
  SessionComment,
  SessionNote,
} from '../../../apps/web/src/domains/coaching/index.ts';
import type { FoodEntry, FoodGoal, FoodTrainerReads } from '../../../apps/web/src/domains/food/index.ts';
import type {
  PerformedSet,
  StrengthTrainerReads,
  WorkoutSession,
} from '../../../apps/web/src/domains/strength/index.ts';
import type { Decimal } from '@reps/shared/decimal';
import type { AccountId, OperationId, Uuid } from '@reps/shared/ids';
import { err, ok, type Result } from '@reps/shared/result';
import type { CivilDate, IanaZone, Instant } from '@reps/shared/time';
import { ALEX } from './consent.ts';

export type CoachCall = { name: string; args: unknown; operationId?: OperationId };

let seq = 0;
export const fakeUuid = (prefix = '7e000000'): Uuid =>
  `${prefix}-0000-4000-8000-${String((seq += 1)).padStart(12, '0')}` as Uuid;

export const EXERCISE = '7e000000-0000-4000-8000-00000000e001' as Uuid;

export function set(over: Partial<PerformedSet> = {}): PerformedSet {
  return {
    id: fakeUuid('7e5e0000'),
    exerciseId: EXERCISE,
    position: 1,
    loadValue: '30' as Decimal,
    loadUnit: 'kg',
    reps: 8,
    exerciseName: 'Ramat cu haltera',
    excludedFromComparison: false,
    ...over,
  };
}

export function session(clientId: AccountId, over: Partial<WorkoutSession> = {}): WorkoutSession {
  const date = (over.sessionDate ?? '2026-12-08') as CivilDate;
  return {
    id: fakeUuid('7e5d0000'),
    clientId,
    sessionDate: date,
    source: 'logged',
    confirmedAt: `${date}T17:00:00.000Z` as Instant,
    revision: 1,
    deletedAt: null,
    sets: [set()],
    ...over,
  };
}

export interface FakeTrainerReads {
  strength: StrengthTrainerReads;
  food: FoodTrainerReads;
  calls: CoachCall[];
  sessions: WorkoutSession[];
  entries: FoodEntry[];
  /** The goals the trainer saved for the client (C-FO-23). */
  goals: FoodGoal[];
  readable: () => boolean;
  nutritionReadable: () => boolean;
}

export function fakeTrainerReads(options: {
  sessions?: WorkoutSession[];
  entries?: FoodEntry[];
  readable?: () => boolean;
  nutritionReadable?: () => boolean;
}): FakeTrainerReads {
  const fake: FakeTrainerReads = {
    calls: [],
    sessions: options.sessions ?? [],
    entries: options.entries ?? [],
    goals: [],
    readable: options.readable ?? (() => true),
    nutritionReadable: options.nutritionReadable ?? (() => true),
    strength: {
      async listClientSessions(clientId, options) {
        fake.calls.push({ name: 'listClientSessions', args: { clientId } });
        if (!fake.readable()) return ok([]);
        const to = options?.to;
        const found = fake.sessions
          .filter((s) => s.clientId === clientId && s.deletedAt === null && (to === undefined || s.sessionDate <= to))
          .sort((a, b) => (a.sessionDate < b.sessionDate ? 1 : -1))
          .map((s) => structuredClone(s));
        return ok(options?.limit === undefined ? found : found.slice(0, options.limit));
      },
      async listPreviousSessions(sessionId) {
        // The server trims to the previous comparable session per exercise; the earlier sessions of the same client give
        // selectComparisonSets the same answer, which is what the screens show.
        fake.calls.push({ name: 'listPreviousSessions', args: { sessionId } });
        const viewed = fake.readable() ? fake.sessions.find((s) => s.id === sessionId && s.deletedAt === null) : null;
        if (!viewed) return ok([]);
        return ok(
          fake.sessions
            .filter((s) => s.clientId === viewed.clientId && s.id !== viewed.id && s.deletedAt === null)
            .filter(
              (s) =>
                s.sessionDate < viewed.sessionDate ||
                (s.sessionDate === viewed.sessionDate && s.confirmedAt < viewed.confirmedAt),
            )
            .sort((a, b) => (a.sessionDate < b.sessionDate ? 1 : -1))
            .map((s) => structuredClone(s)),
        );
      },
      async getClientSession(sessionId) {
        fake.calls.push({ name: 'getClientSession', args: { sessionId } });
        const found = fake.readable() ? fake.sessions.find((s) => s.id === sessionId && s.deletedAt === null) : null;
        return found ? ok(structuredClone(found)) : err({ kind: 'not_found' });
      },
    },
    food: {
      async getClientFoodDay({ clientId, date }) {
        fake.calls.push({ name: 'getClientFoodDay', args: { clientId, date } });
        if (!fake.nutritionReadable()) return ok([]);
        return ok(
          fake.entries.filter((e) => e.clientId === clientId && e.journalDate === date && e.deletedAt === null),
        );
      },
      async saveTrainerGoal({ clientId, input }, { operationId }) {
        fake.calls.push({ name: 'saveTrainerGoal', operationId, args: { clientId, input } });
        if (!fake.nutritionReadable()) return err({ kind: 'denied' });
        const goal: FoodGoal = {
          id: fakeUuid('7e900000'),
          clientId,
          setBy: ALEX.id,
          energy: input.energy,
          proteinG: input.proteinG ?? null,
          fatG: input.fatG ?? null,
          carbohydrateG: input.carbohydrateG ?? null,
          effectiveFrom: input.effectiveFrom,
          revision: 1,
        };
        fake.goals.push(goal);
        return ok(goal);
      },
      async getClientGoals({ clientId }) {
        if (!fake.nutritionReadable()) return ok([]);
        return ok(fake.goals.filter((g) => g.clientId === clientId));
      },
    },
  };
  return fake;
}

export function foodEntry(clientId: AccountId, over: Partial<FoodEntry> = {}): FoodEntry {
  return {
    id: fakeUuid('7ef00000'),
    clientId,
    route: 'manual',
    foodName: 'Iaurt natural',
    labelEnergyValue: '60' as Decimal,
    energyUnit: 'kcal',
    basis: 'per_100_g',
    preparationState: 'as_sold',
    portionQuantity: '150' as Decimal,
    portionMeasure: 'g',
    energyValue: '90' as Decimal,
    proteinPerBasis: null,
    fatPerBasis: null,
    carbohydratePerBasis: null,
    fibrePerBasis: null,
    sugarsPerBasis: null,
    saltPerBasis: null,
    saturatedFatPerBasis: null,
    cholesterolPerBasis: null,
    sodiumPerBasis: null,
    journalDate: '2026-12-08' as CivilDate,
    entryZone: 'Europe/Bucharest' as IanaZone,
    copiedFrom: null,
    replacedBy: null,
    recordedAt: '2026-12-08T08:00:00.000Z' as Instant,
    updatedAt: null,
    deletedAt: null,
    revision: 1,
    ...over,
  };
}

export interface FakeCoaching extends CoachingData {
  calls: CoachCall[];
  notes: SessionNote[];
  comments: SessionComment[];
  prep: Map<string, PreparationNote>;
  /** The session revisions the server holds (BR-029). */
  sessionRevision: Map<string, number>;
  /** The account the fake answers for, and whether it is the pair's trainer or client. */
  me: AccountId;
  role: 'trainer' | 'client';
  readable: () => boolean;
  /** The next answer of a command, by name, instead of the computed one. */
  answer: Map<string, Result<unknown, unknown>>;
  /** While set, a publish waits for it before answering. */
  gate: Promise<void> | null;
  /** The notes whose display the server has recorded (C-CH-04); a note not in it is unread (D-463). */
  displayed: Set<Uuid>;
}

const NOW = '2026-12-08T17:02:00.000Z' as Instant;

export function note(over: Partial<SessionNote> = {}): SessionNote {
  return {
    id: fakeUuid('7e0e0000'),
    sessionId: fakeUuid(),
    trainerId: ALEX.id,
    authorName: ALEX.name,
    authorEmail: ALEX.email,
    body: '+2 repetări la 30 kg',
    reviewedRevision: 1,
    sessionRevision: 1,
    workoutChangedAfterNote: false,
    firstPublishedAt: NOW,
    editedAt: null,
    revision: 1,
    ...over,
  };
}

export function fakeCoaching(options: {
  me: AccountId;
  role: 'trainer' | 'client';
  readable?: () => boolean;
  notes?: SessionNote[];
  comments?: SessionComment[];
  prep?: PreparationNote[];
}): FakeCoaching {
  const take = (name: string) => {
    const a = fake.answer.get(name);
    if (a) fake.answer.delete(name);
    return a;
  };
  const fake: FakeCoaching = {
    calls: [],
    notes: options.notes ?? [],
    comments: options.comments ?? [],
    prep: new Map((options.prep ?? []).map((p) => [p.relationshipId, p])),
    sessionRevision: new Map(),
    me: options.me,
    role: options.role,
    readable: options.readable ?? (() => true),
    answer: new Map(),
    gate: null,
    displayed: new Set(),
    async listSessionNotes({ sessionId }) {
      fake.calls.push({ name: 'listSessionNotes', args: { sessionId } });
      const visible = fake.role === 'client' || fake.readable();
      return ok(visible ? fake.notes.filter((n) => n.sessionId === sessionId).map((n) => ({ ...n })) : []);
    },
    async countSessionNotes({ sessionIds }) {
      fake.calls.push({ name: 'countSessionNotes', args: { sessionIds } });
      const counts = new Map<Uuid, number>();
      for (const n of fake.role === 'client' || fake.readable() ? fake.notes : []) {
        if (sessionIds.includes(n.sessionId)) counts.set(n.sessionId, (counts.get(n.sessionId) ?? 0) + 1);
      }
      return ok(counts);
    },
    async publishSessionNote(input, opts) {
      fake.calls.push({ name: 'publishSessionNote', args: input, operationId: opts.operationId });
      if (fake.gate) await fake.gate;
      const override = take('publishSessionNote');
      if (override) return override as never;
      if (!fake.readable()) return err({ kind: 'denied' });
      const row = note({
        sessionId: input.sessionId,
        trainerId: fake.me,
        body: input.body,
        reviewedRevision: input.reviewedRevision,
        sessionRevision: input.reviewedRevision,
      });
      fake.notes.push(row);
      return ok({ ...row });
    },
    async editSessionNote(input, opts) {
      fake.calls.push({ name: 'editSessionNote', args: input, operationId: opts.operationId });
      const row = fake.notes.find((n) => n.id === input.noteId);
      if (!row || !fake.readable()) return err({ kind: 'denied' });
      Object.assign(row, { body: input.body, editedAt: NOW, revision: row.revision + 1 });
      return ok({ ...row });
    },
    async recordNoteDisplayed({ noteId }) {
      fake.calls.push({ name: 'recordNoteDisplayed', args: { noteId } });
      fake.displayed.add(noteId);
      return ok(undefined);
    },
    async listUnreadNotes() {
      fake.calls.push({ name: 'listUnreadNotes', args: null });
      const failed = take('listUnreadNotes');
      if (failed) return failed as never;
      if (fake.role !== 'client') return ok([]);
      const counts = new Map<Uuid, number>();
      for (const n of fake.notes) {
        if (!fake.displayed.has(n.id)) counts.set(n.sessionId, (counts.get(n.sessionId) ?? 0) + 1);
      }
      return ok([...counts].map(([sessionId, unreadCount]) => ({ sessionId, unreadCount })));
    },
    async listSessionComments({ sessionId }) {
      fake.calls.push({ name: 'listSessionComments', args: { sessionId } });
      const failed = take('listSessionComments');
      if (failed) return failed as never;
      const rows = fake.comments.filter((c) => c.sessionId === sessionId);
      if (fake.role === 'client') return ok(rows.map((c) => ({ ...c })));
      return ok(fake.readable() ? rows.filter((c) => c.deletedAt === null).map((c) => ({ ...c })) : []);
    },
    async addSessionComment(input, opts) {
      fake.calls.push({ name: 'addSessionComment', args: input, operationId: opts.operationId });
      const override = take('addSessionComment');
      if (override) return override as never;
      // The same operation id answers the recorded result (BR-019).
      const again = fake.comments.find((c) => (c as SessionComment & { op?: string }).op === opts.operationId);
      if (again) return ok({ ...again });
      const row: SessionComment & { op?: string } = {
        id: fakeUuid('7ec00000'),
        sessionId: input.sessionId,
        clientId: fake.me,
        body: input.body,
        createdAt: NOW,
        editedAt: null,
        deletedAt: null,
        revision: 1,
        op: opts.operationId,
      };
      fake.comments.push(row);
      return ok({ ...row });
    },
    async editSessionComment(input, opts) {
      fake.calls.push({ name: 'editSessionComment', args: input, operationId: opts.operationId });
      const override = take('editSessionComment');
      if (override) return override as never;
      const row = fake.comments.find((c) => c.id === input.commentId);
      if (!row) return err({ kind: 'not_found' });
      Object.assign(row, { body: input.body, editedAt: NOW, revision: row.revision + 1 });
      return ok({ ...row });
    },
    async setSessionCommentDeleted(input, opts) {
      fake.calls.push({ name: 'setSessionCommentDeleted', args: input, operationId: opts.operationId });
      const override = take('setSessionCommentDeleted');
      if (override) return override as never;
      const row = fake.comments.find((c) => c.id === input.commentId);
      if (!row) return err({ kind: 'not_found' });
      Object.assign(row, { deletedAt: input.deleted ? NOW : null, revision: row.revision + 1 });
      return ok({ ...row });
    },
    async getPreparationNote({ relationshipId }) {
      fake.calls.push({ name: 'getPreparationNote', args: { relationshipId } });
      if (fake.role !== 'trainer') return ok(null);
      const row = fake.prep.get(relationshipId);
      return ok(row && !row.hidden ? { ...row } : null);
    },
    async savePreparationNote(input, opts) {
      fake.calls.push({ name: 'savePreparationNote', args: input, operationId: opts.operationId });
      const row = fake.prep.get(input.relationshipId);
      if (row && !row.hidden && row.revision !== input.baseRevision) {
        return err({ kind: 'stale_revision', currentRevision: row.revision, current: { ...row } });
      }
      const next: PreparationNote = {
        relationshipId: input.relationshipId as Uuid,
        body: input.body,
        updatedAt: NOW,
        revision: (row?.revision ?? 0) + 1,
        hidden: false,
      };
      fake.prep.set(input.relationshipId, next);
      return ok({ ...next });
    },
    async setPreparationNoteHidden(input, opts) {
      fake.calls.push({ name: 'setPreparationNoteHidden', args: input, operationId: opts.operationId });
      const row = fake.prep.get(input.relationshipId);
      if (!row) return err({ kind: 'not_found' });
      if (row.revision !== input.baseRevision) {
        return err({ kind: 'stale_revision', currentRevision: row.revision, current: { ...row } });
      }
      Object.assign(row, { hidden: input.hidden, revision: row.revision + 1 });
      return ok({ ...row });
    },
  };
  return fake;
}
