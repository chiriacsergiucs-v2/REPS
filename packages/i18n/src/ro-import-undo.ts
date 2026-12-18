// Romanian keys of the undo action on the import result screen (Task 199, PF-120; SCR-054). Kept in its own table so
// domain work does not collide; merged into `ro`. All texts are proposed here, for the copy review. Counts use label
// then number so no plural agreement is needed (RV3-012); the one plural text holds the one, few and other forms
// separated by ` | `.
export const roImportUndo = {
  'import.undo.action': 'Desfă importul',
  'import.undo.title': 'Desfaci importul?',
  'import.undo.intro':
    'Se șterg antrenamentele create de acest import pe care nu le-ai modificat. Cele modificate de tine rămân.',
  'import.undo.removeHeading': 'Se vor șterge',
  'import.undo.protectHeading': 'Rămân, pentru că le-ai modificat',
  'import.undo.session': '{date} · {sets}',
  'import.undo.sets': '1 serie | {count} serii | {count} de serii',
  'import.undo.nothingToRemove': 'Nu mai este nimic de șters din acest import.',
  'import.undo.confirm': 'Șterge antrenamentele',
  'import.undo.done': 'Import desfăcut.',
  'import.undo.removedCount': 'Antrenamente șterse: {n}',
  'import.undo.protectedCount': 'Antrenamente rămase, modificate de tine: {n}',
  'import.undo.denied': 'Acest import nu mai poate fi desfăcut.',
  'import.undo.failed': 'Importul nu s-a putut desface. Încearcă din nou.',
  'import.undo.previewFailed': 'Nu s-a putut încărca lista. Încearcă din nou.',
} as const satisfies Record<string, string>;
