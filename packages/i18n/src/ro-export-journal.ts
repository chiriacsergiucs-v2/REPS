// Romanian text of the whole-journal export section of SCR-055 (Task 908; approved by the owner 2026-12-23). Kept out
// of the merged `ro` table and loaded with the section's own chunk (QG-18, D-481). Typed keys as `t()` (QG-07).
export const roExportJournal = {
  'exportJournal.title': 'Exportă tot jurnalul (JSON)',
  'exportJournal.scope':
    'Fișierul conține jurnalul tău: antrenamente, exerciții și program, activități introduse și importate, mâncare, alimente și rețete proprii, apă, posturi, măsurători, obiective, rutine și setări, plus datele ciclului menstrual și alegerile de partajare a lor, dacă le ai. Nu conține înregistrările șterse, fotografiile trimise cu sesizările și check-in-urile săptămânale. Și nici obiectivele stabilite de un antrenor care nu mai are acces.',
  'exportJournal.download': 'Descarcă tot jurnalul',
  'exportJournal.none': 'Nicio înregistrare de exportat',
} as const satisfies Record<string, string>;

export type ExportJournalKey = keyof typeof roExportJournal;

export function tJournal(key: ExportJournalKey): string {
  return roExportJournal[key];
}
