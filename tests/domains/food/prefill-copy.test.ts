// prefillCopy (C-FO-12; F-032, D-340, BR-014, D-306): a draft with every source input, today's date and the lineage;
// nothing is written, and the source value is never changed.
import { describe, expect, test } from 'vitest';
import {
  computePortionEnergy,
  prefillCopy,
  validateFoodEntryInput,
  type FoodEntry,
} from '../../../apps/web/src/domains/food/model/index.ts';
import type { Decimal } from '../../../apps/web/src/shared/decimal.ts';
import type { AccountId, Uuid } from '../../../apps/web/src/shared/ids.ts';
import type { CivilDate, IanaZone, Instant } from '../../../apps/web/src/shared/time.ts';

const yogurt: FoodEntry = {
  id: '11111111-0000-4000-8000-000000000001' as Uuid,
  clientId: '0b6a1e1c-6d1f-4b8e-9a51-3f3c1a2b4c5d' as AccountId,
  route: 'manual',
  foodName: 'Iaurt natural',
  labelEnergyValue: '60' as Decimal,
  energyUnit: 'kcal',
  basis: 'per_100_g',
  preparationState: 'not_stated',
  portionQuantity: '150' as Decimal,
  portionMeasure: 'g',
  energyValue: '90' as Decimal,
  proteinPerBasis: null,
  fatPerBasis: null,
  carbohydratePerBasis: null,
  fibrePerBasis: null,
  sugarsPerBasis: null,
  saltPerBasis: null,
  saturatedFatPerBasis: null,
  cholesterolPerBasis: null,
  sodiumPerBasis: null,
  journalDate: '2026-12-07' as CivilDate,
  entryZone: 'Europe/Bucharest' as IanaZone,
  copiedFrom: null,
  replacedBy: null,
  recordedAt: '2026-12-07T08:00:00.000Z' as Instant,
  updatedAt: null,
  deletedAt: null,
  revision: 1,
};

describe('prefillCopy', () => {
  test('T-122 the 7 Dec yogurt copied to 8 Dec with 100 g gives 60 kcal; the source stays 90', () => {
    const before = structuredClone(yogurt);
    const copy = prefillCopy(yogurt, '2026-12-08' as CivilDate);
    expect(copy.copiedFromDate).toBe('2026-12-07');
    expect(copy.markers).toEqual(['portionQuantity', 'preparationState']);
    expect(copy.draft).toMatchObject({
      route: 'copy',
      journalDate: '2026-12-08',
      copiedFrom: yogurt.id,
      portionQuantity: '150',
    });
    const input = validateFoodEntryInput({ ...copy.draft, portionQuantity: '100' });
    expect(input.ok && input.value).toMatchObject({ route: 'copy', copiedFrom: yogurt.id, portionQuantity: '100' });
    if (input.ok && input.value.route !== 'energy_only') {
      expect(computePortionEnergy(input.value)).toEqual({ ok: true, value: '60' });
    }
    expect(yogurt).toEqual(before);
  });

  test('T-121 prefillCopy writes nothing: it is a pure value (the source object is unchanged)', () => {
    const frozen = Object.freeze({ ...yogurt });
    expect(() => prefillCopy(frozen, '2026-12-08' as CivilDate)).not.toThrow();
  });

  test('T-122 D-301 a copy of an energy-only entry leaves the basis unchosen', () => {
    const energyOnly: FoodEntry = {
      ...yogurt,
      route: 'energy_only',
      basis: 'whole_portion',
      preparationState: null,
      portionQuantity: null,
      portionMeasure: null,
      labelEnergyValue: '500' as Decimal,
      energyValue: '500' as Decimal,
    };
    expect(prefillCopy(energyOnly, '2026-12-08' as CivilDate).draft).toMatchObject({
      basis: null,
      portionQuantity: '',
    });
  });
});
