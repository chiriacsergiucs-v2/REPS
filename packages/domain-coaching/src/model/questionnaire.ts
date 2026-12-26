// coaching questionnaire rules (Task 460, PT-849; F-073): pure, kernel only.
import type { Uuid } from '@reps/shared/ids';
import { addDays, type CivilDate, type Instant, type IsoWeekday, mondayOf } from '@reps/shared/time';

export type Questionnaire = {
  relationshipId: Uuid;
  questions: string[];
  weekday: IsoWeekday;
  updatedAt: Instant;
  revision: number;
};

export type QuestionnaireAnswer = {
  relationshipId: Uuid;
  dueDate: CivilDate;
  /** The questions as they were when answered; a later change of the questionnaire does not change them. */
  questions: string[];
  /** Null when skipped; a null element is a blank answer. */
  answers: (string | null)[] | null;
  answeredAt: Instant | null;
  skippedAt: Instant | null;
};

/** The bounds the database enforces (owner decision 2026-12-26). */
export const QUESTIONS_MAX = 30;
export const QUESTION_LENGTH_MAX = 500;
export const ANSWER_LENGTH_MAX = 2000;

export type AnswerStatus = 'unanswered' | 'answered' | 'skipped';
export type AnswerValue = { kind: 'answered'; text: string } | { kind: 'not_answered' };

/** The last due date on or before `today`, the civil date in the person's entry zone (D-334). */
export function latestDueDate(weekday: IsoWeekday, today: CivilDate): CivilDate {
  const thisWeek = addDays(mondayOf(today), weekday - 1);
  return thisWeek > today ? addDays(thisWeek, -7) : thisWeek;
}

/** A row whose answers are all blank stays unanswered: silence is never a negative answer (B:690). */
export function answerStatus(row: QuestionnaireAnswer | null): AnswerStatus {
  if (row?.skippedAt) return 'skipped';
  return row?.answeredAt ? 'answered' : 'unanswered';
}

export function answerValue(row: QuestionnaireAnswer, index: number): AnswerValue {
  const text = row.answers?.[index];
  return text ? { kind: 'answered', text } : { kind: 'not_answered' };
}
