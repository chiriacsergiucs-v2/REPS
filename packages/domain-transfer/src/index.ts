// @reps/domain-transfer: the platform-neutral model and data of the transfer domain (ADR-032, Task 704b; source-only, no UI). Other
// areas reach it only through this index (EN-3); the web app adds the screens in apps/web/src/domains/transfer/index.ts.
export * from './model/index.ts';
export { transferData, type ReadError, type TransferData } from './data/index.ts';
export {
  transferUndo,
  type TransferUndo,
  type UndoError,
  type UndoPreview,
  type UndoResult,
  type UndoSession,
} from './data/undo.ts';
export {
  adoptAccount,
  clearImportSession,
  importSessionGeneration,
  dropSentImport,
  keepSentImport,
  mountWizard,
  resetWizard,
  restoreWizard,
  sentImportFor,
  sentImportHeld,
  subscribeSentImport,
  subscribeWizard,
  updateWizard,
  wizardState,
  type SentImportHeld,
} from './data/wizard-store.ts';
