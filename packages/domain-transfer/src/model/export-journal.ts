// The whole-journal export file (C-TR-19, Task 908; ADR-044): the C-TR-18 answer as one JSON file, one list per
// database table under its own name, values as stored (decimals are text, D-408). The CSV files of the workout and food
// exports are separate and unchanged. Pure; imports only the kernel types (EN-4).
import type { CivilDate } from '@reps/shared/time';

/** The answer of C-TR-18 `exportJournal`: the caller's own rows per table; no key is read by the app. */
export type JournalExport = { tables: Readonly<Record<string, ReadonlyArray<Readonly<Record<string, unknown>>>>> };

/** True when no table holds a row: the screen then writes no file. */
export function journalIsEmpty(journal: JournalExport): boolean {
  return Object.values(journal.tables).every((rows) => rows.length === 0);
}

export function formatJournalExport(journal: JournalExport, today: CivilDate): { fileName: string; text: string } {
  return { fileName: `reps-jurnal-${today}.json`, text: `${JSON.stringify(journal, null, 2)}\n` };
}
