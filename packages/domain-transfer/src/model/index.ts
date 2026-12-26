// transfer model: pure rules (EN-4: imports only the shared kernel and other domains' index types).
export type * from './types.ts';
export { ROW_STATUSES } from './types.ts';
export { decodeCsvText, parseCsv, parseCsvText, rawLines } from './csv.ts';
export {
  applyLoadInterpretation,
  applyRowFix,
  cleanLabel,
  exerciseNameKey,
  fingerprintRow,
  interpretRows,
  parseDateCell,
  parseNumberCell,
  parseRepsCell,
  parseUnitCell,
} from './interpret.ts';
export {
  buildImportPayload,
  buildImportPreview,
  countStatuses,
  distinctLabels,
  newExerciseRefs,
  suggestExactMatches,
  type ImportBatchPayload,
  type ImportOutcome,
} from './preview.ts';
export { reconstructBarbellTotal } from './barbell.ts';
export { columnsIssues, columnsOf } from './columns-view.ts';
export {
  ROW_STATUS_KEYS,
  candidateQuery,
  checkRowForm,
  importBlockedKey,
  rowFormOf,
  type RowForm,
} from './preview-view.ts';
export { EXPORT_COLUMNS, EXPORT_FORMAT, formatExportCsv, type ExportHeaders } from './export-csv.ts';
export {
  FOOD_EXPORT_COLUMNS,
  formatFoodExportCsv,
  type FoodExport,
  type FoodExportColumn,
  type FoodExportHeaders,
  type FoodExportTotal,
} from './export-food-csv.ts';
export { formatJournalExport, journalIsEmpty, type JournalExport } from './export-journal.ts';
export {
  parseImportDraft,
  parseSentImport,
  type ImportDraft,
  type ImportRefusal,
  type LoadReadingDraft,
  type MappingDraft,
  type SentImport,
} from './import-draft.ts';
export {
  EMPTY_LOAD_DRAFT,
  EMPTY_MAPPING,
  draftOf,
  headerOf,
  initialWizard,
  loadInterpretationOf,
  mappingOf,
  missingFields,
  rowsOf,
  stepReady,
  tableOf,
  wizardFromDraft,
  type LoadDraft,
  type WizardState,
} from './wizard.ts';
export { fitActivitiesFrom } from './fit.ts';
export { activitySourceName } from './source-name.ts';
export {
  ACTIVITY_KIND_ALL,
  activitySources,
  newActivities,
  orderActivities,
  previewActivities,
  type ActivityPreviewRow,
} from './activities.ts';
