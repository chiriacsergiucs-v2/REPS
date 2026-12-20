// The cells of the two CSV exports (C-TR-08 workouts, C-TR-10 food): RFC 4180 quoting (D-476) and the formula-cell
// guard (G-037, owner-approved 2026-12-14, OWASP). One copy, so a change to the guard reaches both files.

/** A field quoted when it holds a comma, quote, CR or LF; quotes doubled (RFC 4180). */
export function cell(value: string): string {
  return /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

/** A text cell: a leading `=`, `+`, `-` or `@` gets a leading apostrophe so a spreadsheet never reads it as a formula. */
export function textCell(value: string): string {
  return cell(/^[=+\-@]/.test(value) ? `'${value}` : value);
}
