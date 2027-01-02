// Grocery, plate-result and coaching wording both apps share (ADR-041; F-118, F-051, D-327).
import { describe, expect, test } from 'vitest';
import { commentAudienceText } from '@reps/app-core/coaching';
import { GROCERY_UNITS, groceryLineSave, groceryQuantityText, groceryUnitLabel } from '@reps/app-core/grocery';
import { plateResultLines } from '@reps/app-core/strength';
import { t } from '@reps/i18n';
import { tGrocery } from '@reps/i18n/food-grocery';
import type { Uuid } from '@reps/shared/ids';
import type { Decimal } from '@reps/shared/decimal';

const D = (v: string) => v as Decimal;
const quantity = (q: string, unit: string) => groceryQuantityText({ quantity: D(q), unit } as never);

describe('grocery texts', () => {
  test('every offered unit has its own label', () => {
    expect(GROCERY_UNITS).toEqual(['g', 'kg', 'ml', 'l', 'piece']);
    const labels = GROCERY_UNITS.map(groceryUnitLabel);
    expect(new Set(labels).size).toBe(5);
    expect(labels.every(Boolean)).toBe(true);
  });

  test('the quantity carries its unit, with the decimal comma', () => {
    expect(quantity('600', 'g')).toBe(`600 ${t('food.measure.g')}`);
    expect(quantity('1.5', 'kg')).toBe(`1,5 ${tGrocery('food.grocery.kg')}`);
    expect(quantity('250', 'ml')).toBe(`250 ${t('food.measure.ml')}`);
    expect(quantity('2', 'l')).toBe(`2 ${tGrocery('food.grocery.l')}`);
    expect(quantity('1', 'piece')).toContain('1');
    expect(quantity('1', 'piece')).not.toBe(quantity('4', 'piece').replace('4', '1'));
    expect(quantity('4', 'piece')).not.toContain('|');
    expect(quantity('2', 'serving')).toContain('2');
  });
});

describe('plateResultLines', () => {
  test('plates per side, a repeated plate with its count', () => {
    const lines = plateResultLines(
      {
        kind: 'plates',
        perSide: [
          { mass: D('10'), count: 2 },
          { mass: D('2.5'), count: 1 },
        ],
      },
      'kg',
    );
    expect(lines).toEqual([t('plates.result', { plates: '2 × 10 kg + 2,5 kg' })]);
  });

  test('bar only, below the bar, and the nearest totals of an unreachable one', () => {
    expect(plateResultLines({ kind: 'bar_only' }, 'kg')).toEqual([t('plates.barOnly')]);
    expect(plateResultLines({ kind: 'below_bar' }, 'kg')).toEqual([t('plates.belowBar')]);
    const none = (below: string | null, above: string | null) =>
      plateResultLines(
        { kind: 'cannot_be_assembled', below: below as Decimal | null, above: above as Decimal | null },
        'kg',
      );
    expect(none('40', '60')).toEqual([t('plates.infeasible'), t('plates.nearest', { below: '40 kg', above: '60 kg' })]);
    expect(none('40', null)).toEqual([t('plates.infeasible'), t('plates.nearestBelow', { below: '40 kg' })]);
    expect(none(null, '60')).toEqual([t('plates.infeasible'), t('plates.nearestAbove', { above: '60 kg' })]);
    expect(none(null, null)).toEqual([t('plates.infeasible')]);
  });
});

describe('commentAudienceText', () => {
  test('unknown claims nothing; nobody is only you; else the trainers are named', () => {
    expect(commentAudienceText(null)).toBe('');
    expect(commentAudienceText([])).toBe(t('comment.onlyYou'));
    expect(commentAudienceText(['Ana', 'Ion'])).toBe(t('comment.visibleTo', { trainers: 'Ana, Ion' }));
  });
});

test('grocery edits retain the recipe and leave bought rows alone', () => {
  const line = { label: 'Lapte', quantity: D('2'), unit: 'l' as const };
  const item = { ...line, id: 'row' as Uuid, recipeId: 'recipe' as Uuid, quantity: D('1'), checked: false };
  expect(groceryLineSave(null, line)).toEqual({ add: [line] });
  expect(groceryLineSave(item, line)).toEqual({ removeIds: ['row'], add: [{ ...line, recipeId: 'recipe' }] });
  expect(groceryLineSave({ ...item, recipeId: null }, line)).toEqual({ removeIds: ['row'], add: [line] });
  expect(groceryLineSave({ ...item, checked: true }, line)).toBeNull();
});
