// CMP-200 ImportWizard rules (components.md; SM-5): the pure part of the wizard state, shared by the web and the native
// app (Task 742). The state shape, the empty values, the draft it keeps (G-075, D-453) and the reads over it: which
// fields are still missing, the typed load reading, the interpreted rows with the client's fixes, and which step a
// deep link may open. The in-memory store that holds one state is `data/wizard-store.ts`; React hooks stay in each client.
import { parseDecimalRo, type Decimal } from '@reps/shared/decimal';
import type { AccountId, OperationId } from '@reps/shared/ids';
import type {
  ColumnMapping,
  ExerciseLinks,
  FormatChoices,
  ImportSummary,
  LoadInterpretation,
  PreviewRow,
  RawTable,
  RowFix,
} from './types.ts';
import type { ImportBatchPayload } from './preview.ts';
import type { ImportDraft, LoadReadingDraft, MappingDraft } from './import-draft.ts';
import { parseCsvText } from './csv.ts';
import { applyLoadInterpretation, applyRowFix, interpretRows, numberSets } from './interpret.ts';

export type { MappingDraft };

/** SCR-051 load reading as typed (G-073): `kind` null until chosen (BR-038); bar and collars are text as typed. */
export type LoadDraft = LoadReadingDraft;
export const EMPTY_LOAD_DRAFT: LoadDraft = { kind: null, bar: '', collars: '' };

export type WizardState = {
  accountId: AccountId | null;
  file: { name: string; text: string; fingerprint: string } | null;
  unreadable: boolean;
  format: FormatChoices;
  mapping: MappingDraft;
  loadReading: LoadDraft;
  links: ExerciseLinks;
  fixes: Readonly<Record<number, RowFix>>;
  /** SM-5: editing (FileSelected..Previewed), sending (Importing), unconfirmed (ImportUnconfirmed). */
  phase: 'editing' | 'sending' | 'unconfirmed';
  /** Built once per "Importă"; a retry resends it with the same operation id (BR-019). */
  pending: { operationId: OperationId; payload: ImportBatchPayload } | null;
  result: ImportSummary | null;
};

export const EMPTY_MAPPING: MappingDraft = {
  date: null,
  exercise: null,
  load: null,
  reps: null,
  unitSource: null,
  unitColumn: null,
  unitFixed: null,
  setOrder: null,
  session: null,
};

export const initialWizard = (accountId: AccountId | null): WizardState => ({
  accountId,
  file: null,
  unreadable: false,
  format: { delimiter: null, dateOrder: null, decimalMark: null, headerRow: false },
  mapping: EMPTY_MAPPING,
  loadReading: EMPTY_LOAD_DRAFT,
  links: {},
  fixes: {},
  phase: 'editing',
  pending: null,
  result: null,
});

/** The draft of the editing state, or null when there is nothing to keep (no file yet, sending, answered). */
export function draftOf(s: WizardState): ImportDraft | null {
  if (!s.accountId || !s.file || s.phase !== 'editing' || s.pending !== null || s.result !== null) return null;
  return {
    accountId: s.accountId,
    file: s.file,
    format: s.format,
    mapping: s.mapping,
    links: s.links,
    fixes: s.fixes,
    loadReading: s.loadReading,
  };
}

/** Resume (G-075): the state a stored draft restores. */
export function wizardFromDraft(draft: ImportDraft): WizardState {
  return {
    ...initialWizard(draft.accountId),
    file: draft.file,
    format: draft.format,
    mapping: draft.mapping,
    links: draft.links,
    fixes: draft.fixes,
    ...(draft.loadReading ? { loadReading: draft.loadReading } : {}),
  };
}

/** The file's records under the chosen delimiter; null before a delimiter is chosen or when the file is unreadable. */
export function tableOf(s: WizardState): RawTable | null {
  if (!s.file || s.format.delimiter === null) return null;
  const table = parseCsvText(s.file.text, s.format.delimiter);
  return table.ok ? table.value : null;
}

/** The column names of record 1 when "Prima linie este antet" is chosen, else null (G-074). */
export function headerOf(s: WizardState, table: RawTable | null): ReadonlyArray<string> | null {
  return s.format.headerRow === true && table ? (table.rows[0] ?? null) : null;
}

/** The required fields still missing (F-023 E2), in screen order. */
export function missingFields(m: MappingDraft): Array<'date' | 'exercise' | 'load' | 'unit' | 'reps'> {
  const missing: Array<'date' | 'exercise' | 'load' | 'unit' | 'reps'> = [];
  if (m.date === null) missing.push('date');
  if (m.exercise === null) missing.push('exercise');
  if (m.load === null) missing.push('load');
  if (
    m.unitSource === null ||
    (m.unitSource === 'column' && m.unitColumn === null) ||
    (m.unitSource === 'fixed' && m.unitFixed === null)
  )
    missing.push('unit');
  if (m.reps === null) missing.push('reps');
  return missing;
}

export function mappingOf(m: MappingDraft): ColumnMapping | null {
  if (missingFields(m).length > 0 || m.date === null || m.exercise === null || m.load === null || m.reps === null)
    return null;
  const unit =
    m.unitSource === 'column' && m.unitColumn !== null
      ? { column: m.unitColumn }
      : m.unitFixed !== null
        ? { fixed: m.unitFixed }
        : null;
  if (unit === null) return null;
  return {
    date: m.date,
    exercise: m.exercise,
    load: m.load,
    unit,
    reps: m.reps,
    ...(m.setOrder === null ? {} : { setOrder: m.setOrder }),
    ...(m.session === null ? {} : { session: m.session }),
  };
}

type MassError = 'not_a_number' | 'negative';
/** A bar or collar mass as typed: a non-negative number, else why not. */
function massOf(raw: string): { value: Decimal } | { error: MassError } {
  const parsed = parseDecimalRo(raw);
  if (!parsed.ok) return { error: 'not_a_number' };
  return parsed.value.startsWith('-') ? { error: 'negative' } : { value: parsed.value };
}

/** The typed load reading: the interpretation (null = as recorded) or the field errors of "plates per side". */
export function loadInterpretationOf(
  d: LoadDraft,
): { ok: true; value: LoadInterpretation | null } | { ok: false; bar: MassError | null; collars: MassError | null } {
  if (d.kind === null) return { ok: true, value: null };
  if (d.kind === 'total') return { ok: true, value: { kind: 'total' } };
  const bar = massOf(d.bar);
  const collars = massOf(d.collars);
  if ('value' in bar && 'value' in collars)
    return { ok: true, value: { kind: 'perSide', bar: bar.value, collars: collars.value } };
  return {
    ok: false,
    bar: 'error' in bar ? bar.error : null,
    collars: 'error' in collars ? collars.error : null,
  };
}

/** The interpreted rows with the client's row corrections applied (C-TR-02, SM-5 row 7). */
export function rowsOf(s: WizardState): PreviewRow[] | null {
  const table = tableOf(s);
  const mapping = mappingOf(s.mapping);
  if (!table || !mapping) return null;
  const reading = loadInterpretationOf(s.loadReading);
  if (!reading.ok) return null;
  const fixed = applyLoadInterpretation(interpretRows(table, s.format, mapping), reading.value).map((row) => {
    const fix = s.fixes[row.rowNumber];
    return fix ? applyRowFix(row, fix) : row;
  });
  return numberSets(fixed, mapping);
}

/** The step a deep link may open: a later step without its earlier choices redirects to the first (navigation.md). */
export function stepReady(s: WizardState, step: 2 | 3 | 4 | 5): boolean {
  if (step === 5) return s.result !== null;
  const formatDone = s.file !== null && s.format.delimiter && s.format.dateOrder && s.format.decimalMark;
  if (!formatDone || tableOf(s) === null) return false;
  return step === 2 ? true : mappingOf(s.mapping) !== null && loadInterpretationOf(s.loadReading).ok;
}
