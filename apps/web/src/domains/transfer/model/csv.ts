// C-TR-01 parseCsv (F-023 step 1, E1; TH-033). The file is decoded as strict UTF-8 on the device; bytes that are not
// UTF-8, or that hold a NUL or other C0 control character (a binary file), are "cannot be read as CSV" (SM-5 row 2).
// Quoting follows RFC 4180: a field that starts with `"` runs to the next lone `"`, `""` is one quote, and the
// delimiter and line ends inside it are text. A quote inside an unquoted field is kept as text. Lines end with CRLF,
// LF or CR; empty lines are skipped. Cells are strings only: nothing is evaluated (formulas, HTML, script, T-117).
import { err, ok, type Result } from '../../../shared/result.ts';
import type { Invalid } from '../../../shared/errors.ts';
import type { Delimiter, RawTable } from './types.ts';

const SEPARATOR: Record<Delimiter, string> = { comma: ',', semicolon: ';', tab: '\t' };
const unreadable = (code: string): Result<never, Invalid<'file'>> => err({ kind: 'invalid', field: 'file', code });

/** Strict UTF-8 text without a byte-order mark; a binary or non-UTF-8 file is invalid. */
export function decodeCsvText(bytes: Uint8Array): Result<string, Invalid<'file'>> {
  let text: string;
  try {
    text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: false }).decode(bytes);
  } catch {
    return unreadable('not_utf8');
  }
  // C0 controls other than tab, LF and CR (and DEL) do not occur in a text spreadsheet export.
  if (hasControl(text)) return unreadable('binary');
  return ok(text);
}

function hasControl(text: string): boolean {
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    if ((code < 0x20 && code !== 0x09 && code !== 0x0a && code !== 0x0d) || code === 0x7f) return true;
  }
  return false;
}

/** The file's lines as they are (SCR-050 before a delimiter is chosen). */
export function rawLines(text: string): string[] {
  return text.split(/\r\n|\n|\r/).filter((line) => line !== '');
}

export function parseCsvText(text: string, delimiter: Delimiter): Result<RawTable, Invalid<'file'>> {
  const sep = SEPARATOR[delimiter];
  const rows: string[][] = [];
  const lines: number[] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  let fieldStarted = false;
  let line = 1;
  let rowLine = 1;
  const endRow = () => {
    row.push(field);
    if (!(row.length === 1 && field === '' && !fieldStarted)) {
      rows.push(row);
      lines.push(rowLine);
    }
    row = [];
    field = '';
    fieldStarted = false;
  };
  for (let i = 0; i < text.length; i += 1) {
    const ch = text.charAt(i);
    if (quoted) {
      if (ch === '"') {
        if (text.charAt(i + 1) === '"') {
          field += '"';
          i += 1;
        } else {
          quoted = false;
        }
      } else {
        if (ch === '\n' || (ch === '\r' && text.charAt(i + 1) !== '\n')) line += 1;
        field += ch;
      }
      continue;
    }
    if (ch === '"' && field === '' && !fieldStarted) {
      quoted = true;
      fieldStarted = true;
    } else if (ch === sep) {
      row.push(field);
      field = '';
      fieldStarted = false;
    } else if (ch === '\r' || ch === '\n') {
      if (ch === '\r' && text.charAt(i + 1) === '\n') i += 1;
      endRow();
      line += 1;
      rowLine = line;
    } else {
      field += ch;
      fieldStarted = true;
    }
  }
  if (quoted) return unreadable('unclosed_quote');
  endRow();
  return ok({ rows, lines });
}

export function parseCsv(bytes: Uint8Array, delimiter: Delimiter): Result<RawTable, Invalid<'file'>> {
  const text = decodeCsvText(bytes);
  return text.ok ? parseCsvText(text.value, delimiter) : text;
}
