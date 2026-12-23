// Task 472 (F-137, T-216): dayStory, mealStory and drawStoryPicture with a recording canvas in place of the browser one.
import { afterEach, describe, expect, test, vi } from 'vitest';
import { formatCivilDate } from '@reps/i18n';
import type { Decimal } from '@reps/shared/decimal';
import type { CivilDate } from '@reps/shared/time';
import { drawStoryPicture } from '../../../apps/web/src/domains/food/ui/story-picture.ts';
import { dayStory, mealStory, storyExclusions } from '../../../packages/domain-food/src/model/story.ts';
import type { DayMacros } from '../../../packages/domain-food/src/model/totals.ts';
import type { DayTotals, FoodEntry } from '../../../packages/domain-food/src/model/types.ts';

const D = (v: string) => v as Decimal;
const DATE = '2026-12-08' as CivilDate;
const entry = (over: Record<string, unknown> = {}) =>
  ({
    foodName: 'Iaurt',
    journalDate: DATE,
    energyUnit: 'kcal',
    energyValue: D('1234.5'),
    portionQuantity: D('37.5'),
    portionMeasure: 'g',
    ...over,
  }) as unknown as FoodEntry;
const totals: DayTotals = {
  journalDate: DATE,
  lines: [
    { unit: 'kJ', totalUnrounded: D('100'), entryCount: 1 },
    { unit: 'kcal', totalUnrounded: D('1234.5'), entryCount: 2 },
  ],
};
const macros: DayMacros = {
  journalDate: DATE,
  lines: [{ macro: 'protein', total: D('12.5'), entriesWithValue: 1, entriesWithout: 0 }],
};
const day = { entries: [entry(), entry({ foodName: null })], totals };

function drawn(content: ReturnType<typeof mealStory>): string {
  const lines: string[] = [];
  const context = {
    measureText: (text: string) => ({ width: text.length }),
    fillRect: () => undefined,
    fillText: (text: string) => void lines.push(text),
  };
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => context }), documentElement: {} });
  vi.stubGlobal('getComputedStyle', () => ({ getPropertyValue: () => '' }));
  expect(drawStoryPicture(content)).not.toBeNull();
  return lines.join('\n');
}
afterEach(() => vi.unstubAllGlobals());

describe('dayStory and mealStory', () => {
  test('T-216 day energy and macros are the view values, kcal first, nothing summed here', () => {
    const items = dayStory(day, macros, []).items;
    expect(items.filter((i) => i.field === 'energy')).toEqual([
      { field: 'energy', unit: 'kcal', energy: '1234.5' },
      { field: 'energy', unit: 'kJ', energy: '100' },
    ]);
    expect(items).toContainEqual({ field: 'entry_count', count: 3 });
    expect(items.some((i) => i.field === 'protein')).toBe(true);
  });

  test('macros of another date are not shown, and an empty day has a date only', () => {
    expect(dayStory(day, { ...macros, journalDate: '2026-12-07' as CivilDate }, []).items).not.toContainEqual(
      expect.objectContaining({ field: 'protein' }),
    );
    expect(dayStory({ entries: [], totals: { journalDate: DATE, lines: [] } }, null, []).items).toEqual([
      { field: 'date', date: DATE },
    ]);
  });

  test('an excluded field has no item; an unknown token excludes nothing', () => {
    const items = dayStory(day, macros, ['energy', 'food_names', 'nonsense']).items;
    expect(items.map((i) => i.field)).toEqual(['date', 'entry_count', 'protein']);
    expect(mealStory(entry(), ['portion', 'date']).items.map((i) => i.field)).toEqual(['food_names', 'energy']);
  });

  test('a meal without a portion has no portion item', () => {
    const items = mealStory(entry({ portionQuantity: null, portionMeasure: null }), []).items;
    expect(items.map((i) => i.field)).toEqual(['date', 'food_names', 'energy']);
  });
});

describe('storyExclusions (Task 473)', () => {
  test('with no saved row the food names are left out; a saved choice wins, also an empty one', () => {
    expect(storyExclusions(null)).toEqual(['food_names']);
    expect(storyExclusions({ excludedFields: [] })).toEqual([]);
    expect(storyExclusions({ excludedFields: ['energy'] })).toEqual(['energy']);
  });
});

describe('drawStoryPicture', () => {
  test('T-216 an excluded field is absent from the drawn image and numbers are ro-RO', () => {
    const all = drawn(mealStory(entry(), []));
    expect(all).toContain('Iaurt');
    expect(all).toContain('37,5');
    expect(all).toContain('1.235');
    expect(all).toContain(formatCivilDate(DATE, 'long'));
    const cut = drawn(mealStory(entry(), ['food_names', 'portion']));
    expect(cut).not.toContain('Iaurt');
    expect(cut).not.toContain('37,5');
  });

  test('no canvas context answers null', () => {
    vi.stubGlobal('document', { createElement: () => ({ getContext: () => null }) });
    expect(drawStoryPicture(mealStory(entry(), []))).toBeNull();
  });
});
