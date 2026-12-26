// The React-free view logic of the column mapping (SCR-051, F-023 step 3, E2), shared by the web and the native screens.
// It answers message keys, never text: each client passes them to `t()`.
import type { RawTable } from './types.ts';
import { loadInterpretationOf, missingFields, type LoadDraft, type MappingDraft } from './wizard.ts';

const FIELD_KEYS = {
  date: 'import.field.date',
  exercise: 'import.field.exercise',
  load: 'import.field.load',
  unit: 'import.field.unit',
  reps: 'import.field.reps',
} as const;

/** How many columns the file has, and the first non-empty data cell of one (original text). */
export function columnsOf(table: RawTable, header: ReadonlyArray<string> | null) {
  const columns = table.rows.reduce((max, row) => Math.max(max, row.length), 0);
  const dataRows = header ? table.rows.slice(1) : table.rows;
  const sample = (column: number) => dataRows.map((row) => row[column] ?? '').find((cell) => cell.trim() !== '') ?? '';
  return { columns, sample };
}

/** What still blocks "Continuă", and the errors of the bar and collar masses. */
export function columnsIssues(mapping: MappingDraft, draft: LoadDraft) {
  const reading = loadInterpretationOf(draft);
  const missing = missingFields(mapping).map((f) => FIELD_KEYS[f]);
  const massErrorKey = (field: 'bar' | 'collars') => {
    const code = reading.ok ? null : reading[field];
    // Shown once the field has been typed in; an empty field is explained by the reason next to "Continuă".
    if (code === null || (code === 'not_a_number' && draft[field].trim() === '')) return null;
    return code === 'negative' ? ('form.notNegative' as const) : ('form.number' as const);
  };
  return { missing, readingMissing: !reading.ok, massErrorKey };
}
