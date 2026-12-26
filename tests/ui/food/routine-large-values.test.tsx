// Audit batch B008 (P1-02): a routine item with energy or portion of 1000 or more prefills without grouping and is
// saved with the same values. The screen is rendered directly: F-031 is off in every build.
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { clearPendingStore } from '@reps/backend';
import { t } from '@reps/i18n';
import type { FoodRoutineItems, FoodSuggestions } from '@reps/domain-food';
import type { Uuid } from '@reps/shared/ids';
import type { CivilDate, IanaZone } from '@reps/shared/time';
import { RoutineScreen } from '../../../apps/web/src/domains/food/ui/RoutineScreen.tsx';
import type { FoodContext } from '../../../apps/web/src/domains/food/ui/shared.ts';
import { fakeFood, OWNER } from '../../find-it/fakes/food.ts';

beforeEach(() => clearPendingStore());

const context = {
  data: fakeFood(),
  accountId: OWNER,
  nav: {},
  today: '2026-12-08' as CivilDate,
  zone: 'Europe/Bucharest' as IanaZone,
  online: true,
} as unknown as FoodContext;

const input = (name: string) => screen.getByRole('textbox', { name }) as HTMLInputElement;

describe('SCR-068 large values', () => {
  test.each([
    ['1500', '1200', '1500', '1200'],
    ['12345.5', '1000.25', '12345,5', '1000,25'],
  ])('energy %s and portion %s are kept through an edit', async (energy, portion, shownEnergy, shownPortion) => {
    const item = {
      id: 'r1' as Uuid,
      foodName: 'Terci',
      labelEnergyValue: energy,
      energyUnit: 'kJ',
      basis: 'per_100_g',
      preparationState: 'not_stated',
      portionQuantity: portion,
      weekdays: [1],
      active: true,
      revision: 2,
    };
    const saveRoutineItem = vi.fn(async () => ({ ok: true as const, value: item }));
    const user = userEvent.setup();
    render(
      <RoutineScreen
        {...context}
        itemId={'r1' as Uuid}
        suggestions={
          {
            getRoutineSources: async () => ({ ok: true, value: { items: [item], states: [] } }),
          } as unknown as FoodSuggestions
        }
        routineItems={{ saveRoutineItem } as unknown as FoodRoutineItems}
      />,
    );
    await screen.findByRole('button', { name: t('action.save') });
    expect(input(t('food.form.value')).value).toBe(shownEnergy);
    expect(input(t('food.form.portion')).value).toBe(shownPortion);
    await user.click(screen.getByRole('button', { name: t('action.save') }));
    await waitFor(() => expect(saveRoutineItem).toHaveBeenCalledTimes(1));
    expect((saveRoutineItem.mock.calls as unknown as [unknown][])[0]?.[0]).toMatchObject({
      itemId: 'r1',
      baseRevision: 2,
      labelEnergyValue: energy,
      portionQuantity: portion,
    });
  });
});
