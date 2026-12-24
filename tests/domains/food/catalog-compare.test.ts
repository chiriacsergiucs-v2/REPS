// Task 250 (F-005 Food catalog lookup) and Task 260 (F-101 comparison): an unknown value of a catalog product stays
// unknown, in the mapper, in the prefilled label form and in a comparison (BR-008).
import { describe, expect, test } from 'vitest';
import type { CivilDate, IanaZone } from '@reps/shared/time';
import { toCatalogProduct } from '../../../packages/domain-food/src/data/catalog.ts';
import { catalogDraft, type CatalogProduct } from '../../../packages/domain-food/src/model/catalog.ts';
import { compareFoods } from '../../../packages/domain-food/src/model/compare.ts';

const row = (over: Record<string, unknown> = {}) =>
  ({
    id: 'p1',
    source: 'curated',
    sourceCode: 's-1',
    name: 'Iaurt sintetic',
    gtin: null,
    energyKcalPer100g: '60.50',
    proteinPer100g: null,
    fatPer100g: '0',
    carbohydratePer100g: null,
    fetchedAt: '2026-12-01T02:00:00+02:00',
    ...over,
  }) as CatalogProduct;
const DATE = '2026-12-08' as CivilDate;
const ZONE = 'Europe/Bucharest' as IanaZone;

describe('catalog mapper and draft', () => {
  test('unknown stays null, zero stays zero and the time is an instant', () => {
    expect(toCatalogProduct(row())).toMatchObject({
      energyKcalPer100g: '60.5',
      proteinPer100g: null,
      fatPer100g: '0',
      carbohydratePer100g: null,
      fetchedAt: '2026-12-01T00:00:00.000Z',
    });
  });

  test('the draft is per 100 g in kcal with the portion empty, holding only the known macros', () => {
    const draft = catalogDraft(toCatalogProduct(row()), DATE, ZONE);
    expect(draft).toMatchObject({
      route: 'catalog',
      catalogProductId: 'p1',
      foodName: 'Iaurt sintetic',
      labelEnergyValue: '60,5',
      energyUnit: 'kcal',
      basis: 'per_100_g',
      portionQuantity: '',
      journalDate: DATE,
    });
    expect(draft.macros).toStrictEqual({ fatPerBasis: '0' });
  });

  test('an unknown energy leaves the field empty, never zero', () => {
    expect(catalogDraft(row({ energyKcalPer100g: null }), DATE, ZONE).labelEnergyValue).toBe('');
  });
});

describe('compareFoods', () => {
  test('is the first value minus the second, exact, and unknown when either side is unknown', () => {
    const first = row({ energyKcalPer100g: '60.1', proteinPer100g: '4', fatPer100g: '0.2', carbohydratePer100g: null });
    const second = row({
      energyKcalPer100g: '60.3',
      proteinPer100g: null,
      fatPer100g: '0.1',
      carbohydratePer100g: '5',
    });
    expect(compareFoods(first, second)).toEqual([
      { field: 'energyKcalPer100g', difference: '-0.2' },
      { field: 'proteinPer100g', difference: null },
      { field: 'fatPer100g', difference: '0.1' },
      { field: 'carbohydratePer100g', difference: null },
    ]);
  });
});
