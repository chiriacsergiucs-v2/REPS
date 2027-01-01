// @reps/domain-strength: the platform-neutral model and data of the strength domain (ADR-032, Task 704b; source-only, no UI). Other
// areas reach it only through this index (EN-3); the web app adds the screens in apps/web/src/domains/strength/index.ts.
export * from './model/index.ts';
export {
  backendEquipmentTags,
  backendServer,
  createStrengthData,
  deviceDrafts,
  loadActivityServer,
  readPreviousSet,
  readPreviousSets,
  type PreviousSetValues,
  strengthData,
  strengthTrainerReads,
  type ActivityServer,
  type CommandOptions,
  type DraftPort,
  type EquipmentTagServer,
  type FinishOutcome,
  type ReadError,
  type ReassignAnswer,
  type RevisedSet,
  type StrengthData,
  type StrengthServer,
  type StrengthTrainerReads,
} from './data/index.ts';
export {
  catalogImageUri,
  getCatalogExercise,
  searchExerciseCatalog,
  type CatalogExercise,
  type CatalogExerciseDetail,
  type CatalogExerciseImage,
} from './data/catalog.ts';
export { strengthSeriesReads, type StrengthDay, type StrengthSeriesReads } from './data/series.ts';
export { strengthWeekReads, type StrengthWeekReads, type WeekSummary } from './data/week.ts';
export { backendScheduleServer, type ScheduleReadError, type ScheduleServer } from './data/schedule.ts';
export { backendRoutineServer, deleteAllRoutines, type RoutineServer } from './data/routines.ts';
