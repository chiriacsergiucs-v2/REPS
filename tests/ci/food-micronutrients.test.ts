// Tasks 986 to 988: the pure mapping of vitamins and minerals. A value the source lacks is absent, never zero
// (BR-008), and an implausible crowd-entered value is dropped. No database is used.
import { describe, expect, test } from 'vitest';
import { offMicronutrients, usdaMicronutrients } from '../../scripts/ops/food-micronutrients.mjs';
import { muscles } from '../../scripts/ops/import-exercise-catalog.mjs';

describe('micronutrients', () => {
  test('Open Food Facts grams become the unit of the key', () => {
    const cells: Record<string, string> = { calcium_100g: '0.12', 'vitamin-b12_100g': '0.0000025', iron_100g: '' };
    expect(offMicronutrients((column: string) => cells[column] ?? '')).toEqual({
      calcium_mg: 120,
      vitamin_b12_ug: 2.5,
    });
  });

  test('an implausible or negative value is left out, and nothing stated is null', () => {
    const cells: Record<string, string> = { calcium_100g: '1576', iron_100g: '-1' };
    expect(offMicronutrients((column: string) => cells[column] ?? '')).toBeNull();
  });

  test('USDA amounts are already in the unit of the key, and zero is a stated value', () => {
    expect(
      usdaMicronutrients(
        new Map([
          [1087, 12],
          [1089, 0],
        ]),
      ),
    ).toEqual({ calcium_mg: 12, iron_mg: 0 });
  });
});

test('muscle names of the three sources share one vocabulary', () => {
  expect(muscles(['Abdominals', 'abs', 'Trapezius', 'lower back'])).toEqual(['abs', 'traps', 'lower-back']);
  expect(muscles()).toEqual([]);
});
