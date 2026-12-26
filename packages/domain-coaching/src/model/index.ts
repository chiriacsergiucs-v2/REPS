// coaching model: pure rules (EN-4: the kernel and other domains' index types only).
export type * from './types.ts';
export { selectComparisonSets } from './comparison.ts';
export { checkText, codePointLength, commentAudience, sendableText, TEXT_MAX_LENGTH } from './text.ts';
export type { TextCheck } from './text.ts';
export { failedSend } from './send.ts';
export { comparePlan } from './compare-plan.ts';
export type { PlanExerciseMark, PlannedExercise, PlanVersion } from './compare-plan.ts';
export {
  ANSWER_LENGTH_MAX,
  answerStatus,
  answerValue,
  latestDueDate,
  QUESTION_LENGTH_MAX,
  QUESTIONS_MAX,
} from './questionnaire.ts';
export type { AnswerStatus, AnswerValue, Questionnaire, QuestionnaireAnswer } from './questionnaire.ts';
