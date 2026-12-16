// @ritm/domain-strength: the platform-neutral model and data of the strength domain (ADR-032, Task 704b; source-only, no UI). Other
// areas reach it only through this index (EN-3); the web app adds the screens in apps/web/src/domains/strength/index.ts.
export * from './model/index.ts';
export {
  backendServer,
  createStrengthData,
  deviceDrafts,
  loadActivityServer,
  strengthData,
  strengthTrainerReads,
  type ActivityServer,
  type DraftPort,
  type FinishOutcome,
  type StrengthData,
  type StrengthServer,
  type StrengthTrainerReads,
} from './data/index.ts';
