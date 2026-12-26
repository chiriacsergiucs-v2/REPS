// The React-free view logic of the import preview (SCR-053; BR-019, D-352), shared by the web and the native screens. It
// answers message keys, never text: each client passes them to `t()`.
import { parseReps } from '@reps/domain-strength';
import { parseDecimalRo } from '@reps/shared/decimal';
import { parseCivilDate } from '@reps/shared/time';
import type { LoadUnit, PreviewRow, RowFix, RowStatus } from '../model/index.ts';

export const ROW_STATUS_KEYS = {
  ready: 'import.status.ready',
  needs_confirmation: 'import.status.confirm',
  duplicate: 'import.status.duplicate',
  possible_duplicate: 'import.status.possible',
  unresolved_exercise: 'import.status.unresolved',
} as const satisfies Record<RowStatus, string>;

/** What the row dialog (CMP-207) edits, as typed. */
export type RowForm = { date: string; unit: LoadUnit | null; load: string; reps: string };

export const rowFormOf = (row: PreviewRow): RowForm => ({
  date: row.date ?? '',
  unit: row.unit,
  load: row.load ? row.load.replace('.', ',') : '',
  reps: row.reps === null ? '' : String(row.reps),
});

/** The field errors (reps ≥ 1, load ≥ 0, D-352) and, when there is none, the fix to apply. */
export function checkRowForm({ date, unit, load, reps }: RowForm) {
  const parsedDate = parseCivilDate(date);
  const parsedLoad = parseDecimalRo(load);
  const parsedReps = parseReps(reps);
  const errors = {
    date: parsedDate.ok ? null : ('import.dateRequired' as const),
    unit: unit ? null : ('active.unitRequired' as const),
    load: !parsedLoad.ok
      ? ('form.number' as const)
      : parsedLoad.value.startsWith('-')
        ? ('form.notNegative' as const)
        : null,
    reps: parsedReps.ok
      ? null
      : parsedReps.error === 'below_one'
        ? ('active.repsMin' as const)
        : ('active.repsInteger' as const),
  };
  const valid = Object.values(errors).every((e) => e === null);
  const fix: RowFix | null =
    valid && parsedDate.ok && parsedLoad.ok && parsedReps.ok && unit
      ? { date: parsedDate.value, unit, load: parsedLoad.value, reps: parsedReps.value }
      : null;
  return { errors, fix };
}

/** What the duplicate check (C-TR-04) is asked for; `key` changes exactly when the question does. */
export function candidateQuery(rows: ReadonlyArray<PreviewRow> | null) {
  const fingerprints = rows?.map((r) => r.fingerprint) ?? [];
  const dates = [...new Set((rows ?? []).flatMap((r) => (r.date ? [r.date] : [])))];
  return { fingerprints, dates, key: JSON.stringify([fingerprints, dates]) };
}

/** Why "Importă" is blocked, or `undefined` when it is not. */
export const importBlockedKey = (online: boolean, ready: number) =>
  !online ? ('import.needsOnline' as const) : ready === 0 ? ('import.nothingReady' as const) : undefined;
