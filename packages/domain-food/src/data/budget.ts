// Weekly budget adapter (Task 212, PT-410; PF-107): reads `food_week_progress` (C-FO-54) and saves the week's budget through
// `food_set_weekly_budget` (C-FO-53) with `runCommand` (C-PL-01). The caller holds the operation id and passes the same one
// on a retry (ADR-010). Owner-only: the database decides (ADR-009). Kept apart from `FoodData` so the day screens and their
// fakes are unchanged. Imports only the backend door and the kernel, no other domain (EN-3).
import { callFunction, runCommand, type CommandError, type CommandName } from '@reps/backend';
import type { Decimal } from '@reps/shared/decimal';
import type { Invalid, Transport, Unauthenticated } from '@reps/shared/errors';
import { err, ok, type Result } from '@reps/shared/result';
import type { CivilDate } from '@reps/shared/time';
import type { WeekBudget, WeekProgress, WeekSubtotal } from '../model/budget.ts';
import type { EnergyUnit } from '../model/types.ts';
import type { CommandOptions } from './index.ts';

const SET: CommandName = 'food_set_weekly_budget';

export type BudgetField = 'weekStart' | 'energyKcal' | 'effectiveFrom';
export type BudgetReadError = Unauthenticated | Transport | Invalid<'weekStart'>;
export type BudgetInput = { weekStart: CivilDate; energyKcal: Decimal; effectiveFrom?: CivilDate };
export type SavedBudget = WeekBudget & { weekStart: CivilDate };

export interface FoodBudgetData {
  /** C-FO-54: the budget of the week that starts on this Monday and the kcal and kJ subtotals of its seven journal dates. */
  getWeekProgress(weekStart: CivilDate): Promise<Result<WeekProgress, BudgetReadError>>;
  /** C-FO-53: sets the week's budget; a repeat of the operation id returns the stored result. */
  setWeeklyBudget(
    input: BudgetInput,
    opts: CommandOptions,
  ): Promise<Result<SavedBudget, CommandError<Invalid<BudgetField>>>>;
}

type RawProgress = {
  weekStart: CivilDate;
  budget: { energyKcal: string; effectiveFrom: CivilDate; revision: number } | null;
  subtotals: { energyUnit: EnergyUnit; total: string; entryCount: number }[];
};
type Reply<T> = { ok: true; value: T } | { ok: false; error: { kind: string; field?: string; code?: string } };

export const foodBudget: FoodBudgetData = {
  async getWeekProgress(weekStart) {
    const outcome = await callFunction('food_week_progress', { p_week_start: weekStart });
    if (outcome.kind === 'offline' || outcome.kind === 'unconfirmed') return err({ kind: outcome.kind });
    if (outcome.kind !== 'answer') return err({ kind: 'unauthenticated' });
    const body = outcome.body as Reply<RawProgress>;
    if (!body.ok) {
      return err(
        body.error.kind === 'invalid'
          ? { kind: 'invalid', field: 'weekStart', code: body.error.code ?? 'invalid' }
          : { kind: 'unauthenticated' },
      );
    }
    const raw = body.value;
    const subtotals: WeekSubtotal[] = raw.subtotals.map((s) => ({
      unit: s.energyUnit,
      total: s.total as Decimal,
      entryCount: Number(s.entryCount),
    }));
    return ok({
      weekStart: raw.weekStart,
      budget: raw.budget
        ? {
            energyKcal: raw.budget.energyKcal as Decimal,
            effectiveFrom: raw.budget.effectiveFrom,
            revision: Number(raw.budget.revision),
          }
        : null,
      subtotals,
    });
  },
  async setWeeklyBudget(input, opts) {
    const done = await runCommand<
      { weekStart: CivilDate; energyKcal: string; effectiveFrom: CivilDate; revision: number },
      Invalid<BudgetField>
    >(
      SET,
      {
        p_input: {
          weekStart: input.weekStart,
          // The server reads a JSON number; the exact text is kept as typed (no clamping, QG-15).
          energyKcal: Number(input.energyKcal),
          ...(input.effectiveFrom ? { effectiveFrom: input.effectiveFrom } : {}),
        },
      },
      opts,
    );
    return done.ok
      ? ok({
          weekStart: done.value.weekStart,
          energyKcal: done.value.energyKcal as Decimal,
          effectiveFrom: done.value.effectiveFrom,
          revision: Number(done.value.revision),
        })
      : done;
  },
};
