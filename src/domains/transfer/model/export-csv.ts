// C-TR-08 formatExportCsv (F-060, BR-037, D-418). PROVISIONAL FORMAT: the export format is OPEN-312 (owner decision,
// WP-062 blocked). This is the recommended interim "comma variant" of docs/flow-10/owner-decisions.md: RFC 4180
// (comma, CRLF line ends, fields quoted when they hold a comma, quote, CR or LF, quotes doubled), ISO dates, decimal
// point, UTF-8. Formula-cell handling is not decided (OPEN-312, WP-062): cells are written as recorded. The header names
// are passed in, so the caller writes them in the UI language (QG-07).
import type { CivilDate } from '../../../shared/time.ts';
import type { ExportRow } from './types.ts';

export const EXPORT_FORMAT = { status: 'provisional', decision: 'OPEN-312', variant: 'comma' } as const;

export type ExportHeaders = Record<keyof ExportRow, string>;
export const EXPORT_COLUMNS: ReadonlyArray<keyof ExportRow> = [
  'sessionId',
  'workoutDate',
  'exercise',
  'setOrder',
  'load',
  'unit',
  'reps',
];

function cell(value: string): string {
  return /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

export function formatExportCsv(
  rows: ReadonlyArray<ExportRow>,
  headers: ExportHeaders,
  today: CivilDate,
): { fileName: string; text: string } {
  const lines = [EXPORT_COLUMNS.map((c) => cell(headers[c]))];
  for (const row of rows) lines.push(EXPORT_COLUMNS.map((c) => cell(String(row[c]))));
  return { fileName: `ritm-antrenamente-${today}.csv`, text: `${lines.map((l) => l.join(',')).join('\r\n')}\r\n` };
}
