// C-TR-02 interpretRows and C-TR-03 fingerprintRow (F-023 steps 2-3, 5; BR-038, BR-039, BR-041, D-333, D-352).
// A cell is read only under the format the client confirmed: a date by the confirmed order, a number by the confirmed
// decimal mark, a unit from its column ("kg" or "lb") or the one fixed unit. Anything that cannot be read
// unambiguously (no confirmed choice, text month names, thousands separators, a unit in the load cell, an unknown
// unit, reps that are not a whole number ≥ 1, a negative load) makes the row "needs confirmation"; nothing is guessed,
// rounded or clamped (ADR-012). Pure: no I/O, no clock.
import { parseCivilDate, type CivilDate } from '@reps/shared/time';
import type { Decimal } from '@reps/shared/decimal';
import { reconstructBarbellTotal } from './barbell.ts';
import type {
  ColumnMapping,
  DateOrder,
  DecimalMark,
  FormatChoices,
  LoadInterpretation,
  LoadUnit,
  PreviewRow,
  RawTable,
  RowFix,
  RowProblem,
} from './types.ts';

const pad = (n: string) => n.padStart(2, '0');

/** A date cell under the confirmed order; null when no order is confirmed or the cell is not a real day. */
export function parseDateCell(raw: string, order: DateOrder | null): CivilDate | null {
  if (order === null) return null;
  const m = /^(\d{1,4})[./-](\d{1,2})[./-](\d{1,4})$/.exec(raw.trim());
  if (!m) return null;
  const [, a = '', b = '', c = ''] = m;
  const [y, mo, d] = order === 'ymd' ? [a, b, c] : order === 'dmy' ? [c, b, a] : [c, a, b];
  if (y.length !== 4 || mo.length > 2 || d.length > 2) return null;
  const date = parseCivilDate(`${y}-${pad(mo)}-${pad(d)}`);
  return date.ok ? date.value : null;
}

/** A non-negative number cell under the confirmed decimal mark, as a canonical decimal (D-408); else null. */
export function parseNumberCell(raw: string, mark: DecimalMark | null): Decimal | null {
  if (mark === null) return null;
  const m = (mark === 'point' ? /^(\d+)(?:\.(\d+))?$/ : /^(\d+)(?:,(\d+))?$/).exec(raw.trim());
  if (!m) return null;
  const whole = (m[1] ?? '').replace(/^0+(?=\d)/, '');
  const fraction = (m[2] ?? '').replace(/0+$/, '');
  return (fraction ? `${whole}.${fraction}` : whole) as Decimal;
}

/** Repetitions: a whole number ≥ 1 written with digits only (D-352). */
export function parseRepsCell(raw: string): number | null {
  const text = raw.trim();
  if (!/^\d{1,9}$/.test(text)) return null;
  const n = Number(text);
  return n >= 1 ? n : null;
}

/** "kg" or "lb" in any letter case; anything else is unknown (BR-039). */
export function parseUnitCell(raw: string): LoadUnit | null {
  const text = raw.trim().toLowerCase();
  return text === 'kg' || text === 'lb' ? text : null;
}

/** The label as kept: NFC and trimmed (BR-040 keeps the original text; this only removes edge spaces). */
export const cleanLabel = (raw: string): string => raw.normalize('NFC').trim();

/** The exercise name key of D-416 / C-ST-26: lower(NFC(trim(name))); parity with strength in tests/transfer. */
export const exerciseNameKey = (name: string): string => cleanLabel(name).toLowerCase();

const cellAt = (cells: ReadonlyArray<string>, index: number | undefined): string =>
  index === undefined ? '' : (cells[index] ?? '');

function problemsOf(row: Omit<PreviewRow, 'problems' | 'status' | 'fingerprint'>): RowProblem[] {
  const problems: RowProblem[] = [];
  if (row.date === null) problems.push('date');
  if (row.load === null) problems.push('load');
  if (row.unit === null) problems.push('unit');
  if (row.reps === null) problems.push('reps');
  if (row.exerciseLabel === '') problems.push('exercise');
  if (row.setOrder === null) problems.push('setOrder');
  return problems;
}

/**
 * C-TR-03: the BR-041 fields, normalized (ISO date, label key, set order, canonical load, unit, reps). A row with a
 * field that could not be read also carries its cells, so two unreadable rows never share a fingerprint by accident.
 */
export function fingerprintRow(row: PreviewRow): string {
  const complete = row.date !== null && row.load !== null && row.unit !== null && row.reps !== null;
  return JSON.stringify([
    'r1',
    row.date,
    exerciseNameKey(row.exerciseLabel),
    row.sessionLabel,
    row.setOrder,
    row.load,
    row.unit,
    row.reps,
    complete ? null : row.cells,
  ]);
}

function finish(base: Omit<PreviewRow, 'problems' | 'status' | 'fingerprint'>): PreviewRow {
  const problems = problemsOf(base);
  const row: PreviewRow = {
    ...base,
    problems,
    status: problems.length > 0 ? 'needs_confirmation' : 'ready',
    fingerprint: '',
  };
  return { ...row, fingerprint: fingerprintRow(row) };
}

/** C-TR-02: every record of the table (but a chosen header record) becomes one row; statuses here are `ready` or `needs_confirmation`. */
export function interpretRows(
  table: RawTable,
  format: Pick<FormatChoices, 'dateOrder' | 'decimalMark' | 'headerRow'>,
  mapping: ColumnMapping,
): PreviewRow[] {
  // G-074: with "Prima linie este antet" record 1 holds column names, not data; row numbers stay the file's lines.
  const skip = format.headerRow === true ? 1 : 0;
  const rows = table.rows.slice(skip).map((cells, at) => {
    const index = at + skip;
    const date = parseDateCell(cellAt(cells, mapping.date), format.dateOrder);
    const exerciseLabel = cleanLabel(cellAt(cells, mapping.exercise));
    const sessionLabel = cellAt(cells, mapping.session).trim();
    const unit = 'fixed' in mapping.unit ? mapping.unit.fixed : parseUnitCell(cellAt(cells, mapping.unit.column));
    return finish({
      rowNumber: table.lines[index] ?? index + 1,
      cells: [...cells],
      date,
      load: parseNumberCell(cellAt(cells, mapping.load), format.decimalMark),
      unit,
      reps: parseRepsCell(cellAt(cells, mapping.reps)),
      setOrder: mapping.setOrder === undefined ? null : parseRepsCell(cellAt(cells, mapping.setOrder)),
      sessionLabel,
      exerciseLabel,
      exerciseRef: null,
      confirmedByClient: false,
      duplicateConfirmed: false,
    });
  });
  return numberSets(rows, mapping);
}

/**
 * Without a set-order column a row's set order is its place among the rows of the same date, session and label (stable
 * on re-import). It depends on the other rows, so it is derived again after the client's row corrections: a corrected
 * date must number the row among the sets of its final date, never as a repeat of one of them.
 */
export function numberSets(rows: ReadonlyArray<PreviewRow>, mapping: ColumnMapping): PreviewRow[] {
  if (mapping.setOrder !== undefined) return [...rows];
  const seen = new Map<string, number>();
  return rows.map((row) => {
    const date = row.date ?? cellAt(row.cells, mapping.date).trim();
    const key = JSON.stringify([date, row.sessionLabel, exerciseNameKey(row.exerciseLabel)]);
    const setOrder = (seen.get(key) ?? 0) + 1;
    seen.set(key, setOrder);
    return finish({ ...row, setOrder });
  });
}

const validLoad = (value: Decimal | undefined): value is Decimal =>
  value !== undefined && /^(0|[1-9]\d*)(\.\d*[1-9])?$/.test(value);
const validReps = (value: number | undefined): value is number =>
  value !== undefined && Number.isSafeInteger(value) && value >= 1;

/** The row after the client's correction (SM-5 row 7): invalid corrected values leave the problem in place. */
export function applyRowFix(row: PreviewRow, fix: RowFix): PreviewRow {
  const corrected =
    fix.date !== undefined || fix.unit !== undefined || fix.load !== undefined || fix.reps !== undefined;
  const next = finish({
    rowNumber: row.rowNumber,
    cells: row.cells,
    date: fix.date ?? row.date,
    load: validLoad(fix.load) ? fix.load : fix.load === undefined ? row.load : null,
    unit: fix.unit ?? row.unit,
    reps: validReps(fix.reps) ? fix.reps : fix.reps === undefined ? row.reps : null,
    setOrder: row.setOrder,
    sessionLabel: row.sessionLabel,
    exerciseLabel: row.exerciseLabel,
    exerciseRef: row.exerciseRef,
    confirmedByClient: false,
    duplicateConfirmed: fix.importAnyway === true,
  });
  return { ...next, confirmedByClient: corrected && next.problems.length === 0 };
}

/**
 * G-073, BR-035: the rows under the client's reading of the load column. `perSide` replaces each read load S by
 * B + 2 × S + K in the row's own unit (the fingerprint is recomputed from it); a load that cannot be reconstructed
 * becomes unread (`load` problem), never a guess. `total`, or no choice, returns the rows as recorded (D-346).
 */
export function applyLoadInterpretation(
  rows: ReadonlyArray<PreviewRow>,
  interpretation: LoadInterpretation | null,
): PreviewRow[] {
  if (interpretation === null || interpretation.kind === 'total') return [...rows];
  return rows.map((row) => {
    if (row.load === null) return row;
    const total = reconstructBarbellTotal({
      bar: interpretation.bar,
      perSide: row.load,
      collars: interpretation.collars,
    });
    return finish({
      rowNumber: row.rowNumber,
      cells: row.cells,
      date: row.date,
      load: total.ok ? total.value : null,
      unit: row.unit,
      reps: row.reps,
      setOrder: row.setOrder,
      sessionLabel: row.sessionLabel,
      exerciseLabel: row.exerciseLabel,
      exerciseRef: row.exerciseRef,
      confirmedByClient: row.confirmedByClient,
      duplicateConfirmed: row.duplicateConfirmed,
    });
  });
}
