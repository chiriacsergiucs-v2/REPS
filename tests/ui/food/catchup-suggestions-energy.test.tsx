// Test catch-up for Task 794, the row of planning/test-gaps.md: the suggestions card shows the energy of
// `computePortionEnergy`, and an item the model refuses shows its name only. F-031 is off in every build, so the card
// is rendered directly.
import { render, screen } from '@testing-library/react';
import { describe, expect, test } from 'vitest';
import { t } from '@reps/i18n';
import type { FoodSuggestions } from '@reps/domain-food';
import { computePortionEnergy, formatEnergy, type RoutineItem } from '@reps/domain-food/model';
import type { Decimal } from '@reps/shared/decimal';
import type { Uuid } from '@reps/shared/ids';
import type { CivilDate, IanaZone, Instant } from '@reps/shared/time';
import { SuggestionsCard } from '../../../apps/web/src/domains/food/ui/SuggestionsCard.tsx';
import { fakeFood, OWNER } from '../../find-it/fakes/food.ts';

const DAY = '2026-12-08' as CivilDate;

const item = (id: string, foodName: string, over: Partial<RoutineItem>): RoutineItem => ({
  id: id as Uuid,
  foodName,
  labelEnergyValue: '63' as Decimal,
  energyUnit: 'kcal',
  basis: 'per_100_g',
  preparationState: 'not_stated',
  portionQuantity: '150' as Decimal,
  weekdays: [1, 2, 3, 4, 5, 6, 7],
  active: true,
  ...over,
});

const ITEMS = [
  item('a', 'Iaurt', {}),
  item('b', 'Omletă', { basis: 'per_serving', portionQuantity: '1.5' as Decimal, energyUnit: 'kJ' }),
  item('c', 'Fără porție', { portionQuantity: '0' as Decimal }),
];

describe('Task 794 SuggestionsCard energy', () => {
  test('each line shows the model energy of its portion; an invalid item shows its name only', async () => {
    const suggestions = {
      getRoutineSources: async () => ({ ok: true, value: { items: ITEMS, states: [] } }),
    } as unknown as FoodSuggestions;
    render(
      <SuggestionsCard
        data={fakeFood()}
        accountId={OWNER}
        nav={{ href: (p: string) => p, routines: () => '/mancare/rutine' } as never}
        today={DAY}
        zone={'Europe/Bucharest' as IanaZone}
        online
        now={() => '2026-12-08T10:00:00.000Z' as Instant}
        date={DAY}
        reloadKey={0}
        onChanged={() => undefined}
        suggestions={suggestions}
      />,
    );
    await screen.findByRole('heading', { name: t('food.suggestions.heading') });
    const texts = screen.getAllByRole('listitem').map((row) => row.querySelector('.food__entry-text')?.textContent);
    const shown = (i: number, unit: 'kcal' | 'kJ') => {
      const energy = computePortionEnergy(ITEMS[i] as RoutineItem);
      if (!energy.ok) throw new Error('expected a valid item');
      return `${ITEMS[i]?.foodName} · ${formatEnergy(energy.value)} ${t(`food.unit.${unit}`)}`;
    };
    expect(texts).toEqual([shown(0, 'kcal'), shown(1, 'kJ'), 'Fără porție']);
  });
});
