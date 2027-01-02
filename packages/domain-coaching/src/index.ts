// @reps/domain-coaching: the platform-neutral model and data of the coaching domain (ADR-032, Task 704b; source-only, no UI). Other
// areas reach it only through this index (EN-3); the web app adds the screens in apps/web/src/domains/coaching/index.ts.
export type {
  CoachingError,
  ComparisonSets,
  PlanExerciseMark,
  PlannedExercise,
  PlanVersion,
  PreparationNote,
  SessionComment,
  SessionNote,
  TextCheck,
  UnreadNoteCount,
} from './model/index.ts';
export {
  checkText,
  commentAudience,
  comparePlan,
  failedSend,
  selectComparisonSets,
  sendableText,
  TEXT_MAX_LENGTH,
} from './model/index.ts';
export { coachingData, type CoachingData } from './data/index.ts';
export {
  coachingWeekTags,
  type CoachingWeekTags,
  type WeekTag,
  type WeekTagError,
  type WeekTagReadError,
} from './data/week-tags.ts';
export {
  ANSWER_LENGTH_MAX,
  QUESTION_LENGTH_MAX,
  QUESTIONS_MAX,
  answerStatus,
  answerValue,
  latestDueDate,
  type AnswerStatus,
  type AnswerValue,
  type Questionnaire,
  type QuestionnaireAnswer,
} from './model/questionnaire.ts';
export { coachingQuestionnaire, type CoachingQuestionnaire, type QuestionnaireError } from './data/questionnaire.ts';
export {
  checkPlanDraft,
  EMPTY_PLAN_EXERCISE,
  planDraft,
  PLAN_EXERCISES_MAX,
  PLAN_NAME_MAX,
  PLAN_NOTE_MAX,
  type AssignedWorkout,
  type CoachingPlan,
  type PlanAssignment,
  type PlanContent,
  type PlanDraft,
  type PlanExercise,
  type PlanExerciseDraft,
  type PlanField,
  type PlanProblem,
} from './model/plan.ts';
export { coachingPlans, type CoachingPlans, type PlanError } from './data/plans.ts';
export {
  isStarterToken,
  starterLinks,
  starterTokenFrom,
  type StarterLink,
  type StarterLinks,
  type StarterRoutine,
  type StarterSaveError,
} from './data/starter-links.ts';
