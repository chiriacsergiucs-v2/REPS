// C-TR-09 suggestExactMatches, C-TR-05 buildImportPreview and the C-TR-06 payload (F-023 steps 4-6; BR-040, BR-041,
// D-333, D-346, UI-D12). Pure: the candidates come from the C-TR-04 read; ids for the payload are passed in.
import type { Exercise } from '../../strength/index.ts';
import type { Decimal } from '../../../shared/decimal.ts';
import type { Uuid } from '../../../shared/ids.ts';
import type { CivilDate, IanaZone } from '../../../shared/time.ts';
import { exerciseNameKey } from './interpret.ts';
import type {
  ColumnMapping,
  CsvFormat,
  ExerciseLinks,
  ImportCandidates,
  LoadUnit,
  PreviewRow,
  RowStatus,
} from './types.ts';

/** C-TR-09: equal name keys only (lower(NFC(trim))), never a fuzzy match (D-333, BR-040, OPEN-310). */
export function suggestExactMatches(
  labels: ReadonlyArray<string>,
  exercises: ReadonlyArray<Exercise>,
): Record<string, Uuid | null> {
  const byKey = new Map(exercises.map((e) => [exerciseNameKey(e.name), e.id]));
  return Object.fromEntries(labels.map((label) => [label, byKey.get(exerciseNameKey(label)) ?? null]));
}

/** The distinct non-empty labels of the file in first-seen order, with their row counts (SCR-052). */
export function distinctLabels(rows: ReadonlyArray<PreviewRow>): { label: string; rows: number }[] {
  const counts = new Map<string, number>();
  for (const row of rows) {
    if (row.exerciseLabel !== '') counts.set(row.exerciseLabel, (counts.get(row.exerciseLabel) ?? 0) + 1);
  }
  return [...counts].map(([label, n]) => ({ label, rows: n }));
}

/** Temp ids of the labels linked to a new exercise, `new:<n>` in label order (UI-D12: created only by the import). */
export function newExerciseRefs(rows: ReadonlyArray<PreviewRow>, links: ExerciseLinks): Map<string, string> {
  const refs = new Map<string, string>();
  for (const { label } of distinctLabels(rows)) {
    if (links[label]?.kind === 'new') refs.set(label, `new:${refs.size}`);
  }
  return refs;
}

/**
 * C-TR-05: one status per row, in this order: a row with an unreadable field needs confirmation; an unlinked label is
 * unresolved; a fingerprint already imported (or earlier in this file) is a duplicate; a linked existing exercise with
 * a manual set on the same date is a possible duplicate until the client imports it anyway; else ready.
 */
export function buildImportPreview(
  rows: ReadonlyArray<PreviewRow>,
  candidates: ImportCandidates | null,
  links: ExerciseLinks,
): PreviewRow[] {
  const imported = new Set(candidates?.importedFingerprints ?? []);
  const logged = new Set((candidates?.loggedOn ?? []).map((x) => `${x.date}|${x.exerciseId}`));
  const tempIds = newExerciseRefs(rows, links);
  const seen = new Set<string>();
  return rows.map((row) => {
    const link = links[row.exerciseLabel];
    const exerciseRef =
      link?.kind === 'existing'
        ? link.exerciseId
        : link?.kind === 'new'
          ? (tempIds.get(row.exerciseLabel) ?? null)
          : null;
    let status: RowStatus;
    if (row.problems.length > 0) status = 'needs_confirmation';
    else if (exerciseRef === null) status = 'unresolved_exercise';
    else if (imported.has(row.fingerprint) || seen.has(row.fingerprint)) status = 'duplicate';
    else if (link?.kind === 'existing' && logged.has(`${row.date}|${link.exerciseId}`) && !row.duplicateConfirmed)
      status = 'possible_duplicate';
    else status = 'ready';
    if (status === 'ready' || status === 'possible_duplicate') seen.add(row.fingerprint);
    return { ...row, exerciseRef, status };
  });
}

export function countStatuses(rows: ReadonlyArray<PreviewRow>): Record<RowStatus, number> {
  const counts: Record<RowStatus, number> = {
    ready: 0,
    needs_confirmation: 0,
    duplicate: 0,
    possible_duplicate: 0,
    unresolved_exercise: 0,
  };
  for (const row of rows) counts[row.status] += 1;
  return counts;
}

export type ImportOutcome =
  | 'imported'
  | 'duplicate'
  | 'possible_duplicate_skipped'
  | 'unresolved_exercise'
  | 'needs_confirmation';
const OUTCOME: Record<RowStatus, ImportOutcome> = {
  ready: 'imported',
  duplicate: 'duplicate',
  possible_duplicate: 'possible_duplicate_skipped',
  unresolved_exercise: 'unresolved_exercise',
  needs_confirmation: 'needs_confirmation',
};

/** The `p_batch` of `transfer_import_batch` (data-model.md §4.7). */
export type ImportBatchPayload = {
  fileFingerprint: string;
  format: {
    delimiter: CsvFormat['delimiter'];
    dateOrder: CsvFormat['dateOrder'];
    decimalMark: CsvFormat['decimalMark'];
  };
  columnMapping: ColumnMapping;
  newExercises: { tempId: string; name: string }[];
  sessions: {
    id: Uuid;
    sessionDate: CivilDate;
    entryZone: IanaZone;
    sets: {
      id: Uuid;
      exerciseRef: string;
      position: number;
      loadValue: Decimal;
      loadUnit: LoadUnit;
      reps: number;
      excludedFromComparison: boolean;
      rowNumber: number;
    }[];
  }[];
  rows: {
    rowNumber: number;
    fingerprint: string;
    outcome: ImportOutcome;
    sourceCells?: string[];
    unresolvedLabel?: string;
  }[];
};

/**
 * The import command's payload, built once per "Importă" so a retry resends it unchanged with the same operation id
 * (BR-019). Ready rows form one session per date and source session (D-333), sets in file order. The load convention
 * is not captured (OPEN-306), so every imported set is kept as recorded and excluded from comparison (D-346, BR-035).
 */
export function buildImportPayload(input: {
  rows: ReadonlyArray<PreviewRow>;
  links: ExerciseLinks;
  format: CsvFormat;
  mapping: ColumnMapping;
  fileFingerprint: string;
  zone: IanaZone;
  newId: () => Uuid;
}): ImportBatchPayload {
  const tempIds = newExerciseRefs(input.rows, input.links);
  const sessions = new Map<string, ImportBatchPayload['sessions'][number]>();
  const usedTemp = new Set<string>();
  for (const row of input.rows) {
    if (row.status !== 'ready' || row.date === null || row.load === null || row.unit === null || row.reps === null)
      continue;
    const ref = row.exerciseRef;
    if (ref === null) continue;
    const key = JSON.stringify([row.date, row.sessionLabel]);
    let session = sessions.get(key);
    if (!session) {
      session = { id: input.newId(), sessionDate: row.date, entryZone: input.zone, sets: [] };
      sessions.set(key, session);
    }
    if (ref.startsWith('new:')) usedTemp.add(ref);
    session.sets.push({
      id: input.newId(),
      exerciseRef: ref,
      position: session.sets.length + 1,
      loadValue: row.load,
      loadUnit: row.unit,
      reps: row.reps,
      excludedFromComparison: true,
      rowNumber: row.rowNumber,
    });
  }
  return {
    fileFingerprint: input.fileFingerprint,
    format: { ...input.format },
    columnMapping: input.mapping,
    newExercises: [...tempIds]
      .filter(([, tempId]) => usedTemp.has(tempId))
      .map(([label, tempId]) => ({ tempId, name: label })),
    sessions: [...sessions.values()],
    rows: input.rows.map((row) => {
      const outcome = OUTCOME[row.status];
      return {
        rowNumber: row.rowNumber,
        fingerprint: row.fingerprint,
        outcome,
        ...(outcome === 'imported' ? { sourceCells: [...row.cells] } : {}),
        ...(outcome === 'unresolved_exercise' ? { unresolvedLabel: row.exerciseLabel } : {}),
      };
    }),
  };
}
