// coaching questionnaire data (Task 460, PT-849; F-073) over Task 459's tables and commands. The database decides who
// reads (ADR-009): the questionnaire by the pair, the answers by the client only. Kept apart from `CoachingData` so the
// existing screens and their fakes are unchanged.
import {
  overwrites,
  query,
  readError,
  runCommand,
  type CommandError,
  type ReadError,
  type RunOptions,
} from '@reps/backend';
import type { Denied, Invalid, StaleRevision } from '@reps/shared/errors';
import type { AccountId, Uuid } from '@reps/shared/ids';
import { err, ok, type Result } from '@reps/shared/result';
import type { CivilDate, IsoWeekday } from '@reps/shared/time';
import type { Questionnaire, QuestionnaireAnswer } from '../model/questionnaire.ts';

export type QuestionnaireError =
  Denied | Invalid<'questions' | 'weekday' | 'dueDate' | 'answers'> | StaleRevision<Questionnaire>;
type Opts = Pick<RunOptions, 'operationId' | 'accountId'>;
type Answer<T> = Promise<Result<T, CommandError<QuestionnaireError>>>;

export interface CoachingQuestionnaire {
  /** The pair's questionnaire for the trainer, null when none. */
  getQuestionnaire(relationshipId: Uuid): Promise<Result<Questionnaire | null, ReadError>>;
  /** The questionnaires the signed-in account has to answer. */
  listMyQuestionnaires(accountId: AccountId): Promise<Result<Questionnaire[], ReadError>>;
  /** The client's own answer rows; a trainer reads none. */
  listAnswers(relationshipId: Uuid): Promise<Result<QuestionnaireAnswer[], ReadError>>;
  /** `baseRevision` is null for the first definition. */
  define(
    input: { relationshipId: Uuid; questions: string[]; weekday: IsoWeekday; baseRevision: number | null },
    opts: Opts,
  ): Answer<Questionnaire>;
  answer(
    input: { relationshipId: Uuid; dueDate: CivilDate; answers: string[]; baseRevision: number },
    opts: Opts,
  ): Answer<QuestionnaireAnswer>;
  skip(input: { relationshipId: Uuid; dueDate: CivilDate }, opts: Opts): Answer<QuestionnaireAnswer>;
}

const QUESTIONNAIRE = 'relationshipId:relationship_id,questions,weekday,updatedAt:updated_at,revision';
const ANSWER =
  'relationshipId:relationship_id,dueDate:due_date,questions,answers,answeredAt:answered_at,skippedAt:skipped_at';

export const coachingQuestionnaire: CoachingQuestionnaire = {
  async getQuestionnaire(relationshipId) {
    const rows = await query<Questionnaire>('coaching_questionnaires', QUESTIONNAIRE, {
      relationship_id: relationshipId,
    });
    if (!rows.ok) return err(readError(rows.error));
    return ok(rows.value.find((row) => row.relationshipId === relationshipId) ?? null);
  },
  async listMyQuestionnaires(accountId) {
    const rows = await query<Questionnaire>('coaching_questionnaires', QUESTIONNAIRE, { client_id: accountId });
    return rows.ok ? ok(rows.value) : err(readError(rows.error));
  },
  async listAnswers(relationshipId) {
    const rows = await query<QuestionnaireAnswer>('coaching_questionnaire_answers', ANSWER, {
      relationship_id: relationshipId,
    });
    if (!rows.ok) return err(readError(rows.error));
    return ok(rows.value.filter((row) => row.relationshipId === relationshipId));
  },
  define: (input, opts) =>
    runCommand<Questionnaire, QuestionnaireError>(
      'coaching_define_questionnaire',
      {
        p_relationship_id: input.relationshipId,
        p_questions: input.questions,
        p_weekday: input.weekday,
        p_base_revision: input.baseRevision,
      },
      { ...opts, overwrites: overwrites('questionnaire', input.relationshipId) },
    ),
  answer: (input, opts) =>
    runCommand<QuestionnaireAnswer, QuestionnaireError>(
      'coaching_answer_questionnaire',
      {
        p_relationship_id: input.relationshipId,
        p_due_date: input.dueDate,
        p_answers: input.answers,
        p_base_revision: input.baseRevision,
      },
      { ...opts, overwrites: overwrites('questionnaire_answer', input.relationshipId, input.dueDate) },
    ),
  skip: (input, opts) =>
    runCommand<QuestionnaireAnswer, QuestionnaireError>(
      'coaching_skip_questionnaire',
      { p_relationship_id: input.relationshipId, p_due_date: input.dueDate },
      { ...opts, overwrites: overwrites('questionnaire_answer', input.relationshipId, input.dueDate) },
    ),
};
