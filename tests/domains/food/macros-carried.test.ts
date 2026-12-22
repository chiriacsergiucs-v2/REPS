// Task 772: the protein, fat and carbohydrate of a saved entry survive draftFromEntry, prefillCopy and
// validateFoodEntryInput, so an edit or a copy never erases them.
import { describe, expect, test } from 'vitest';
import { draftFromEntry, prefillCopy, validateFoodEntryInput, type FoodEntry } from '@reps/domain-food/model';
import type { CivilDate } from '@reps/shared/time';

const entry = (over: Record<string, unknown> = {}) =>
  ({
    id: '11111111-0000-4000-8000-000000000001',
    route: 'manual',
    foodName: 'Iaurt',
    labelEnergyValue: '60',
    energyUnit: 'kcal',
    basis: 'per_100_g',
    preparationState: 'not_stated',
    portionQuantity: '150',
    portionMeasure: 'g',
    proteinPerBasis: '3.5',
    fatPerBasis: '0',
    carbohydratePerBasis: '4.7',
    fibrePerBasis: null,
    sugarsPerBasis: null,
    saltPerBasis: null,
    saturatedFatPerBasis: null,
    cholesterolPerBasis: null,
    sodiumPerBasis: null,
    journalDate: '2026-12-07',
    entryZone: 'Europe/Bucharest',
    copiedFrom: null,
    ...over,
  }) as unknown as FoodEntry;
const MACROS = { proteinPerBasis: '3.5', fatPerBasis: '0', carbohydratePerBasis: '4.7' };

describe('Task 772 macros carried', () => {
  test('an edit keeps the three macros through draftFromEntry and validation', () => {
    const done = validateFoodEntryInput(draftFromEntry(entry()));
    expect(done.ok && done.value).toMatchObject(MACROS);
  });

  test('a copy keeps the three macros through prefillCopy and validation', () => {
    const done = validateFoodEntryInput(prefillCopy(entry(), '2026-12-08' as CivilDate).draft);
    expect(done.ok && done.value).toMatchObject(MACROS);
  });

  test('a macro that was not entered stays absent, never 0', () => {
    const source = entry({ fatPerBasis: null, carbohydratePerBasis: null });
    const done = validateFoodEntryInput(draftFromEntry(source));
    expect(done.ok && done.value).toMatchObject({ proteinPerBasis: '3.5' });
    expect(done.ok && done.value).not.toHaveProperty('fatPerBasis');
    expect(done.ok && done.value).not.toHaveProperty('carbohydratePerBasis');
  });
});
