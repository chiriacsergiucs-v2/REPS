// Task 80 (BR-049, D-513): addRepeatDate and REPEAT_MAX_DATES, the device side of C-FO-34. A date is added in date order;
// the source day, a repeated date and an eighth date are refused and the list is never cut.
import { describe, expect, test } from 'vitest';
import { addRepeatDate, REPEAT_MAX_DATES } from '../../../apps/web/src/domains/food/model/index.ts';
import type { CivilDate } from '../../../apps/web/src/shared/time.ts';

const SOURCE = '2026-12-10' as CivilDate;
const d = (day: number) => `2026-12-${String(day).padStart(2, '0')}` as CivilDate;

describe('addRepeatDate', () => {
  test('the limit is 7', () => {
    expect(REPEAT_MAX_DATES).toBe(7);
  });

  test('adds to an empty list', () => {
    expect(addRepeatDate([], SOURCE, d(11))).toEqual({ ok: true, value: [d(11)] });
  });

  test('keeps date order whatever the order of picking, across months and years', () => {
    let list: CivilDate[] = [];
    for (const date of [d(20), d(12), '2027-01-02' as CivilDate, '2026-11-30' as CivilDate]) {
      const next = addRepeatDate(list, SOURCE, date);
      expect(next.ok).toBe(true);
      if (next.ok) list = next.value;
    }
    expect(list).toEqual(['2026-11-30', '2026-12-12', '2026-12-20', '2027-01-02']);
  });

  test('refuses the source day', () => {
    expect(addRepeatDate([d(11)], SOURCE, SOURCE)).toEqual({ ok: false, error: 'source_day' });
  });

  test('refuses a repeated date and leaves the input untouched', () => {
    const list = [d(11), d(12)];
    expect(addRepeatDate(list, SOURCE, d(12))).toEqual({ ok: false, error: 'duplicate' });
    expect(list).toEqual([d(11), d(12)]);
  });

  test('the seventh date is accepted and the eighth is too_many, never cutting the list', () => {
    let list: CivilDate[] = [];
    for (let day = 11; day <= 17; day += 1) {
      const next = addRepeatDate(list, SOURCE, d(day));
      expect(next.ok).toBe(true);
      if (next.ok) list = next.value;
    }
    expect(list).toHaveLength(7);
    expect(addRepeatDate(list, SOURCE, d(18))).toEqual({ ok: false, error: 'too_many' });
    expect(list).toHaveLength(7);
  });

  test('a duplicate at the limit is reported as duplicate, the source day as source_day', () => {
    const full = [d(11), d(12), d(13), d(14), d(15), d(16), d(17)];
    expect(addRepeatDate(full, SOURCE, d(11))).toEqual({ ok: false, error: 'duplicate' });
    expect(addRepeatDate(full, SOURCE, SOURCE)).toEqual({ ok: false, error: 'source_day' });
  });
});
