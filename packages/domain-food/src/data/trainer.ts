// food read of the trainer view (C-FO-08 getClientFoodDay; WP-036). An invoker function: the row policy of
// food_entries decides each row through private.can_read(nutrition, journal_date) (ADR-009, BR-023), so a day the
// trainer may not read answers empty, like a day with no entry (D-424). Entries only: no total, count or average is
// read or computed for a trainer (BR-025, AC-F090-07).
import { callFunction, query, readError } from '@reps/backend';
import { runCommand, overwrites } from '@reps/backend';
import type { AccountId } from '@reps/shared/ids';
import { err, ok, type Result } from '@reps/shared/result';
import type { CivilDate } from '@reps/shared/time';
import type { FoodEntry } from '../model/types.ts';
import type { FoodGoal, GoalError, GoalInput } from '../model/goals.ts';
import {
  GOAL_COLUMNS,
  toEntry,
  toGoal,
  toGoalFromRow,
  type CommandOptions,
  type EntryRow,
  type ReadError,
} from './index.ts';
import type { CommandError } from '@reps/backend';

export interface FoodTrainerReads {
  /** C-FO-08: the client's live entries of one journal date the caller may read now, oldest first. */
  getClientFoodDay(input: { clientId: AccountId; date: CivilDate }): Promise<Result<FoodEntry[], ReadError>>;
  /** C-FO-23 (F-093): a goal the trainer sets for the client, a separate record; denied without an active grant. */
  saveTrainerGoal(
    input: { clientId: AccountId; input: GoalInput },
    opts: CommandOptions,
  ): Promise<Result<FoodGoal, CommandError<GoalError>>>;
  /** C-FO-25: the client's goals the trainer may read now (row policy, canRead nutrition). */
  getClientGoals(input: { clientId: AccountId }): Promise<Result<FoodGoal[], ReadError>>;
}

export const foodTrainerReads: FoodTrainerReads = {
  async getClientFoodDay({ clientId, date }) {
    const outcome = await callFunction('food_get_client_day', { p_client_id: clientId, p_date: date });
    if (outcome.kind === 'answer') return ok((outcome.body as EntryRow[]).map(toEntry));
    return err(readError(outcome));
  },
  async saveTrainerGoal({ clientId, input }, opts) {
    const done = await runCommand<FoodGoal, GoalError>(
      'food_set_trainer_goal',
      { p_client_id: clientId, p_input: input },
      { ...opts, overwrites: overwrites('trainer_goal', clientId, input.effectiveFrom) },
    );
    return done.ok ? ok(toGoal(done.value)) : done;
  },
  async getClientGoals({ clientId }) {
    const rows = await query<Parameters<typeof toGoalFromRow>[0]>(
      'food_goals',
      GOAL_COLUMNS,
      { client_id: clientId },
      undefined,
      { column: 'created_at', ascending: false },
    );
    if (!rows.ok) return err(readError(rows.error));
    // Latest start first and, on the same start, the one saved last (a stable sort), as `food_get_goals` answers.
    return ok(rows.value.map(toGoalFromRow).sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom)));
  },
};
