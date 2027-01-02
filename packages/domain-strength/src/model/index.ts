// strength model: pure rules (EN-4: imports only the shared kernel).
export type * from './types.ts';
export { LOAD_UNITS } from './types.ts';
export {
  findSameName,
  normalizeExerciseName,
  searchExerciseList,
  sessionExerciseNames,
  validateExerciseName,
} from './exercise-name.ts';
export { filterByEquipment, type EquipmentTagged } from './equipment-filter.ts';
export { exerciseSetRows, previewReassign, type ReassignPreview, type ReassignRow } from './reassign.ts';
export {
  parseReps,
  validateEffort,
  validateSet,
  type EffortProblem,
  type SetFormValues,
  type SetProblem,
  type ValidSet,
} from './set.ts';
export {
  activityDurationText,
  activityProblemKey,
  activityProblemMax,
  activityValuesOf,
  emptyActivityValues,
  toActivityFormValues,
  validateActivity,
  type ActivityFormValues,
  type ActivityValues,
  type ActivityMessageKey,
} from './activity.ts';
export {
  addSet,
  deleteSet,
  editSet,
  exerciseOrder,
  exercisePlan,
  finishPayload,
  newDraft,
  parseDraft,
  planProgress,
  restoreSet,
  setEffort,
  setWarmup,
  type ExercisePlan,
} from './draft.ts';
export {
  assignGroup,
  clearGroup,
  groupExercises,
  groupOfExercise,
  sessionBlocks,
  supersetGroups,
  ungroupExercise,
  type SessionBlock,
  type SupersetGroup,
} from './superset.ts';
export { selectResumeSet } from './prefill.ts';
export { previousSetLabel, type PreviousSet } from './previous-set.ts';
export { EPLEY_MODEL, estimateForSet, estimateOneRepMax } from './estimate.ts';
export { exerciseRecords } from './records.ts';
export { weekVolumes } from './week-volume.ts';
export { exerciseProgress } from './progress.ts';
export { convertLoad, convertLoadForDisplay, volumeLoad } from './load.ts';
export { formatCountdown, formatElapsed, restCountdown, validateDuration } from './rest-countdown.ts';
export { calculatePlates, plateFormOf, type PlateForm, type PlatePairDraft } from './plate-form.ts';
export { computePlateBreakdown, parsePairCount, reachableSums, type PlateInput } from './plates.ts';
export { lastDayOf, monthGrid, monthOf } from './calendar.ts';
export { toUnits } from '@reps/shared/decimal';
export {
  DAY_TYPES,
  OVERRIDE_ACTIONS,
  validateScheduleDay,
  validateScheduleOverride,
  weekDates,
  weekdayOfDate,
  weekStartOfDate,
  weekView,
  type DayType,
  type OverrideAction,
  type ScheduleDay,
  type ScheduleDayInput,
  type ScheduleError,
  type ScheduleField,
  type ScheduleOverride,
  type ScheduleOverrideInput,
  type ScheduleWeekday,
  type WeekSchedule,
  type WeekViewDay,
  scheduleProblemKey,
} from './schedule.ts';
export { exerciseRows, type ExerciseRow } from './exercise-rows.ts';
export type * from './routine.ts';
export { applyRoutineChanges, routineChanges, type RoutineChange } from './routine-diff.ts';
export {
  needsAgeNote,
  starterProgram,
  STYLE_REST_SECONDS,
  type ProgramExercise,
  type ProgramLevel,
  type ProgramPlace,
  type ProgramSession,
  type ProgramStyle,
  type ProgramTemplate,
  type StarterProgram,
  type StarterProgramInput,
} from './starter-programs.ts';
