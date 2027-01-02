// @reps/domain-transfer: the platform-neutral model and data of the transfer domain (ADR-032, Task 704b; source-only, no UI). Other
// areas reach it only through this index (EN-3); the web app adds the screens in apps/web/src/domains/transfer/index.ts.
export * from './model/index.ts';
export { transferData, type ReadError, type TransferData } from './data/index.ts';
export { keepResentImports } from './data/resent.ts';
export {
  ROW_STATUS_KEYS,
  candidateQuery,
  checkRowForm,
  importBlockedKey,
  rowFormOf,
  type RowForm,
} from './data/preview-view.ts';
export { fixImportRow, prepareImport, sendPendingImport } from './data/preview-send.ts';
export { activityData, type ActivityData } from './data/activities.ts';
export {
  transferUndo,
  type TransferUndo,
  type UndoError,
  type UndoPreview,
  type UndoResult,
  type UndoSession,
} from './data/undo.ts';
export { importHistory, type ImportHistory, type PastImport } from './data/history.ts';
export {
  adoptAccount,
  mountWizard,
  resetWizard,
  restoreWizard,
  subscribeWizard,
  updateWizard,
  wizardState,
} from './data/wizard-store.ts';
export {
  clearImportSession,
  dropSentImport,
  importSessionGeneration,
  keepSentImport,
  dropRefusedImport,
  refusedImportFor,
  refusedImportHeld,
  restoreSentImport,
  sentImportFor,
  sentImportHeld,
  subscribeSentImport,
  type SentImportHeld,
} from './data/import-session.ts';
