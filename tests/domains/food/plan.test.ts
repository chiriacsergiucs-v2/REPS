// Task 171 (PT-232; F-109): the weekly plan model. A week is Monday to Sunday by civil dates (T-217-style vectors), and
// a draft and an active plan are distinct typed states.
import { describe, expect, test } from 'vitest';
import { isActiveMealPlan, isPlannedSlot, planDate, planDates, type MealPlan } from '@reps/domain-food';
import type { Uuid } from '@reps/shared/ids';
import type { CivilDate } from '@reps/shared/time';

const C = (v: string) => v as CivilDate;

describe('a plan week is Monday to Sunday by civil dates', () => {
  test.each([
    // the DST week of 2026-03-29 and of 2026-10-25 (Europe/Bucharest), a year end and a leap day
    ['2026-03-23', ['2026-03-23', '2026-03-24', '2026-03-25', '2026-03-26', '2026-03-27', '2026-03-28', '2026-03-29']],
    ['2026-10-19', ['2026-10-19', '2026-10-20', '2026-10-21', '2026-10-22', '2026-10-23', '2026-10-24', '2026-10-25']],
    ['2026-12-28', ['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03']],
    ['2028-02-28', ['2028-02-28', '2028-02-29', '2028-03-01', '2028-03-02', '2028-03-03', '2028-03-04', '2028-03-05']],
  ])('the week of %s', (start, days) => {
    expect(planDates(C(start))).toEqual({ ok: true, value: days });
  });

  test('a start that is not a Monday is refused, never moved', () => {
    for (const start of ['2026-12-27', '2026-12-29'])
      expect(planDates(C(start))).toEqual({
        ok: false,
        error: { kind: 'invalid', field: 'weekStart', code: 'not_monday' },
      });
  });

  test('weekday 1 is the Monday and 7 the Sunday', () => {
    expect(planDate(C('2026-12-28'), 1)).toBe('2026-12-28');
    expect(planDate(C('2026-12-28'), 7)).toBe('2027-01-03');
  });
});

describe('draft and active are distinct states', () => {
  const plan = (status: MealPlan['status']) => ({ status }) as MealPlan;
  test('only an active plan counts as active', () => {
    expect([plan('draft'), plan('active')].filter(isActiveMealPlan)).toEqual([plan('active')]);
  });
});

describe('planned slots (Task 319)', () => {
  const slot = 'lunch' as Uuid;
  test('a plan without a selection plans every slot', () => {
    expect(isPlannedSlot({ plannedSlots: null }, 6, slot)).toBe(true);
  });

  test('with a selection, a pair that is missing is not planned', () => {
    const plan = { plannedSlots: [{ weekday: 1 as const, mealSlotId: slot }] };
    expect(isPlannedSlot(plan, 1, slot)).toBe(true);
    expect(isPlannedSlot(plan, 2, slot)).toBe(false);
    expect(isPlannedSlot(plan, 1, 'dinner' as Uuid)).toBe(false);
  });
});
