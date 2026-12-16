// In-memory transfer `data/` fake (ui-tests.md §2 rule 1) with the same answers as the SQL functions
// transfer_import_candidates, transfer_import_batch and transfer_export_workouts: an operation id answers once and
// replays its first answer (BR-019), already imported fingerprints come back as duplicates, and a fault can drop the
// next answer. The session list and the export read the strength fake passed in (the database's one strength state);
// with none, the account has no session.
import type {
  ExportRow,
  ImportBatchPayload,
  ImportDraft,
  SentImport,
  ImportSummary,
  TransferData,
} from '../../../apps/web/src/domains/transfer/index.ts';
import type { Exercise, StrengthData } from '../../../apps/web/src/domains/strength/index.ts';
import type { AccountId, OperationId, Uuid } from '../../../apps/web/src/shared/ids.ts';
import { err, ok } from '../../../apps/web/src/shared/result.ts';
import type { CivilDate } from '../../../apps/web/src/shared/time.ts';

export type ImportFault = 'offline' | 'unconfirmed' | 'lose_answer' | 'invalid' | 'consent_required' | null;

export type FakeTransfer = TransferData & {
  exercises: Exercise[];
  importedFingerprints: Set<string>;
  loggedOn: { date: CivilDate; exerciseId: Uuid }[];
  /** The next import call fails this way (`lose_answer`: the server commits, the answer is lost). */
  importFault: ImportFault;
  importCalls: { operationId: OperationId; payload: ImportBatchPayload }[];
  /** When set, the next import call waits for it before answering (the "sending" state). */
  importGate: Promise<void> | null;
  /** The candidate read answers before another import lands (it sees nothing); the server re-check still runs. */
  staleCandidates: boolean;
  /** Sets stored by committed batches (one per operation id). */
  storedSets: number;
  /** C-TR-07 calls (each is one export event). */
  exportCalls: number;
  seedExercise(name: string): Exercise;
  /** The same-device import drafts by account (G-075); the real store is IndexedDB, tested in device-store.test.ts. */
  drafts: Map<AccountId, ImportDraft>;
  /** Draft calls in order: `save`, `discard`. */
  draftCalls: string[];
  /** The kept results of resent imports by account (G-133). */
  sentImports: Map<AccountId, SentImport>;
  /** Accounts passed to `purgeImportRecordsExcept`, in order. */
  purgeCalls: (AccountId | null)[];
};

let counter = 0;
const id = (): Uuid => `eeeeeeee-0000-4000-8000-${String(++counter).padStart(12, '0')}` as Uuid;

export function fakeTransfer(strength?: Pick<StrengthData, 'listSessions'>): FakeTransfer {
  const answers = new Map<OperationId, ImportSummary>();
  const fake: FakeTransfer = {
    exercises: [],
    importedFingerprints: new Set(),
    loggedOn: [],
    importFault: null,
    importCalls: [],
    importGate: null,
    staleCandidates: false,
    storedSets: 0,
    exportCalls: 0,
    drafts: new Map<AccountId, ImportDraft>(),
    draftCalls: [],
    sentImports: new Map<AccountId, SentImport>(),
    purgeCalls: [],
    async readSentImport(accountId) {
      return ok(fake.sentImports.get(accountId) ?? null);
    },
    async saveSentImport(sent) {
      fake.sentImports.set(sent.accountId, structuredClone(sent));
      return ok(sent);
    },
    async discardSentImport(accountId) {
      fake.sentImports.delete(accountId);
      return ok(null);
    },
    async purgeImportRecordsExcept(keep) {
      fake.purgeCalls.push(keep);
      for (const store of [fake.drafts, fake.sentImports])
        for (const key of [...store.keys()]) if (key !== keep) store.delete(key);
      return ok(null);
    },
    async readImportDraft(accountId) {
      return ok(fake.drafts.get(accountId) ?? null);
    },
    async saveImportDraft(draft) {
      fake.draftCalls.push('save');
      fake.drafts.set(draft.accountId, structuredClone(draft));
      return ok(draft);
    },
    async discardImportDraft(accountId) {
      fake.draftCalls.push('discard');
      fake.drafts.delete(accountId);
      return ok(null);
    },
    seedExercise(name) {
      const exercise = { id: id(), name, revision: 1 };
      fake.exercises.push(exercise);
      return exercise;
    },
    listExercises: async () => ok([...fake.exercises]),
    async getImportCandidates({ fingerprints, dates }) {
      if (fake.staleCandidates) return ok({ importedFingerprints: [], loggedOn: [] });
      return ok({
        importedFingerprints: fingerprints.filter((f) => fake.importedFingerprints.has(f)),
        loggedOn: fake.loggedOn.filter((l) => dates.includes(l.date)),
      });
    },
    async importWorkouts(payload, { operationId }) {
      fake.importCalls.push({ operationId, payload });
      fake.drafts.clear(); // as the real data layer: a recorded import takes the draft with it (G-075)
      const gate = fake.importGate;
      fake.importGate = null;
      if (gate) await gate;
      const fault = fake.importFault;
      fake.importFault = null;
      if (fault === 'offline') return err({ kind: 'offline' });
      if (fault === 'unconfirmed') return err({ kind: 'unconfirmed' });
      if (fault === 'invalid') return err({ kind: 'invalid', field: 'rows', code: 'nothing_to_import' });
      if (fault === 'consent_required') return err({ kind: 'consent_required' });
      const replay = answers.get(operationId);
      if (replay) return ok(replay);
      // The server re-check: a row already imported is a duplicate, its set is not stored (T-116).
      const duplicates = new Set(
        payload.rows.filter((r) => r.outcome === 'imported' && fake.importedFingerprints.has(r.fingerprint)),
      );
      const duplicateRows = new Set([...duplicates].map((r) => r.rowNumber));
      let imported = 0;
      const sessionIds: Uuid[] = [];
      for (const session of payload.sessions) {
        const kept = session.sets.filter((s) => !duplicateRows.has(s.rowNumber));
        if (kept.length > 0) sessionIds.push(session.id);
        imported += kept.length;
      }
      for (const row of payload.rows)
        if (row.outcome === 'imported' && !duplicateRows.has(row.rowNumber))
          fake.importedFingerprints.add(row.fingerprint);
      fake.storedSets += imported;
      const count = (outcome: string) => payload.rows.filter((r) => r.outcome === outcome).length;
      const summary: ImportSummary = {
        batchId: id(),
        rowCount: payload.rows.length,
        importedCount: imported,
        duplicateCount: count('duplicate') + duplicates.size,
        possibleDuplicateSkippedCount: count('possible_duplicate_skipped'),
        unresolvedCount: count('unresolved_exercise'),
        needsConfirmationCount: count('needs_confirmation'),
        sessionIds,
        unresolvedLabels: [
          ...new Set(payload.rows.flatMap((r) => (r.unresolvedLabel === undefined ? [] : [r.unresolvedLabel]))),
        ],
      };
      answers.set(operationId, summary);
      if (fault === 'lose_answer') return err({ kind: 'unconfirmed' });
      return ok(summary);
    },
    listSessions: (from, to) => (strength ? strength.listSessions(from, to) : Promise.resolve(ok([]))),
    // C-TR-10: this fake holds no food journal, so the answer is an empty export (tests are deferred, D-729).
    exportFood: () => Promise.resolve(ok({ entries: [], totals: [] })),
    async exportWorkouts() {
      fake.exportCalls += 1;
      const found = await fake.listSessions(null, null);
      if (!found.ok) return found;
      // transfer_export_workouts order: session date, confirmation time, id, set position.
      const rows: ExportRow[] = [...found.value]
        .sort(
          (a, b) =>
            a.sessionDate.localeCompare(b.sessionDate) ||
            a.confirmedAt.localeCompare(b.confirmedAt) ||
            a.id.localeCompare(b.id),
        )
        .flatMap((s) =>
          [...s.sets]
            .sort((x, y) => x.position - y.position)
            .map((x) => ({
              sessionId: s.id,
              workoutDate: s.sessionDate,
              exercise: x.exerciseName,
              setOrder: x.position,
              load: x.loadValue,
              unit: x.loadUnit,
              reps: x.reps,
            })),
        );
      return ok(rows);
    },
  };
  return fake;
}
