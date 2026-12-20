// Flexible weekly calorie budget model (Task 212, PT-410; PF-107, contracts C-FO-53, C-FO-54). Works on the result of the
// database read `food_week_progress` (Task 211): the week's budget in kcal and one subtotal per energy unit over the seven
// journal dates. Owner's rule (Question 115): a week starts on Monday (D-334), the remaining budget carries within the
// week, it resets on Monday and nothing rolls into the next week. Dates are journal dates, never the device zone (ADR-013):
// the caller passes the journal date of today. Only kcal counts against a kcal budget: kJ is shown apart and never
// converted (BR-003, BR-012). The per-day figure uses the display rule of BR-006 (0 places, half away from zero).
import type { Decimal } from '@reps/shared/decimal';
import type { Invalid } from '@reps/shared/errors';
import { err, ok, type Result } from '@reps/shared/result';
import { addDays, parseCivilDate, type CivilDate } from '@reps/shared/time';
import { addDecimals, compareDecimals, multiplyDecimals } from './energy.ts';
import type { EnergyUnit } from './types.ts';

export type WeekBudget = { energyKcal: Decimal; effectiveFrom: CivilDate; revision: number };
export type WeekSubtotal = { unit: EnergyUnit; total: Decimal; entryCount: number };
/** What the database returned for one week (C-FO-54). */
export type WeekProgress = { weekStart: CivilDate; budget: WeekBudget | null; subtotals: WeekSubtotal[] };

export type BudgetError = Invalid<'weekStart'> | Invalid<'today'>;

export type BudgetRemaining =
  | { kind: 'no_budget' }
  | {
      kind: 'budget';
      /** The budget minus the kcal logged so far in the week, exact; negative when the week is over budget. */
      remaining: Decimal;
      /** Days left in the week counting today, 0 after Sunday. */
      daysLeft: number;
      /** The remaining budget shared over the days left, rounded to a whole kcal; null with no day left or when over budget. */
      perDay: Decimal | null;
      over: boolean;
      /** Entries counted in kJ in this week: shown apart, never converted into the kcal figures. */
      kjEntryCount: number;
    };

const MS_PER_DAY = 86_400_000;
const dayNumber = (d: CivilDate): number => Date.parse(`${d}T00:00:00Z`) / MS_PER_DAY;

/** Whole days between two civil dates, `to` minus `from`. */
function daysBetween(from: CivilDate, to: CivilDate): number {
  return Math.round(dayNumber(to) - dayNumber(from));
}

/** The remaining budget of a week and per remaining day, from the read result and today's journal date. */
export function remainingBudget(progress: WeekProgress, today: CivilDate): Result<BudgetRemaining, BudgetError> {
  if (!parseCivilDate(progress.weekStart).ok || new Date(`${progress.weekStart}T00:00:00Z`).getUTCDay() !== 1) {
    return err({ kind: 'invalid', field: 'weekStart', code: 'not_monday' });
  }
  if (!parseCivilDate(today).ok) return err({ kind: 'invalid', field: 'today', code: 'invalid' });
  if (progress.budget === null) return ok({ kind: 'no_budget' });

  const kcal = progress.subtotals.find((s) => s.unit === 'kcal');
  const kj = progress.subtotals.find((s) => s.unit === 'kJ');
  const remaining = addDecimals(progress.budget.energyKcal, negate(kcal?.total ?? ('0' as Decimal)));
  const sunday = addDays(progress.weekStart, 6);
  // Days left count today to Sunday; today before the week counts the whole week, after it counts none.
  const first = today < progress.weekStart ? progress.weekStart : today;
  const daysLeft = first > sunday ? 0 : daysBetween(first, sunday) + 1;
  const over = compareDecimals(remaining, '0' as Decimal) < 0;
  return ok({
    kind: 'budget',
    remaining,
    daysLeft,
    perDay: over || daysLeft === 0 ? null : perDay(remaining, daysLeft),
    over,
    kjEntryCount: kj?.entryCount ?? 0,
  });
}

function negate(value: Decimal): Decimal {
  return multiplyDecimals(value, '-1' as Decimal);
}

/** `remaining / days`, rounded to a whole number half away from zero, on the exact value (BR-006). */
function perDay(remaining: Decimal, days: number): Decimal {
  // The remaining is read as an exact scaled integer, so the division and the rounding are exact.
  const [whole = '0', fraction = ''] = remaining.split('.');
  const digits = BigInt(whole + fraction);
  const scale = 10n ** BigInt(fraction.length);
  const n = BigInt(days);
  // digits / (scale * n), half away from zero (the remaining is not negative here).
  const denominator = scale * n;
  const rounded = (digits * 2n + denominator) / (denominator * 2n);
  return rounded.toString() as Decimal;
}

/** The Monday of the week that holds a journal date (D-334): the week the budget belongs to. */
export function weekStartOf(date: CivilDate): CivilDate {
  const day = new Date(`${date}T00:00:00Z`).getUTCDay();
  return addDays(date, -((day + 6) % 7));
}
