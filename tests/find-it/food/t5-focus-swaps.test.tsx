// Focus after the food screens' view swaps (audit batch B010, P5-25): the fasting section and the routine form, never on
// the body.
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { clearPendingStore } from '@reps/backend';
import type { FoodRoutineItems, FoodSuggestions } from '@reps/domain-food';
import { t } from '@reps/i18n';
import type { Uuid } from '@reps/shared/ids';
import { ok } from '@reps/shared/result';
import type { CivilDate, IanaZone } from '@reps/shared/time';
import { RoutineScreen } from '../../../apps/web/src/domains/food/ui/RoutineScreen.tsx';
import type { FoodContext } from '../../../apps/web/src/domains/food/ui/shared.ts';
import { rowName } from '../../row-name.ts';
import { fakeFood, OWNER } from '../fakes/food.ts';
import { axeViolations, CLIENT, renderApp, WIDTHS } from '../setup.tsx';
import { resetStrength } from '../strength/strength-render.tsx';
import '../modules/food.ts';

afterEach(async () => {
  vi.restoreAllMocks();
  await resetStrength();
});

const focused = () => document.activeElement;
const expectFocus = (element: () => Element | null) => waitFor(() => expect(focused()).toBe(element()));

describe.each(WIDTHS)('SCR-011 fasting at %i px', (width) => {
  const route = '/mancare/2026-12-08';
  const heading = () => screen.getByRole('heading', { name: t('food.fasting.title') });

  test('start, end and the edit form each leave the focus on the section heading', async () => {
    const food = fakeFood();
    const { user } = renderApp({ route, width, account: CLIENT, data: { food } });
    await user.click(await screen.findByRole('button', { name: t('food.fasting.start') }));
    await screen.findByRole('button', { name: t('food.fasting.end') });
    await expectFocus(heading);
    await user.click(screen.getByRole('button', { name: t('food.fasting.end') }));
    await screen.findByRole('button', { name: t('food.fasting.start') });
    await expectFocus(heading);
    await user.click(screen.getByRole('button', { name: rowName('food.fasting.menu') }));
    await user.click(screen.getByRole('menuitem', { name: t('food.fasting.edit') }));
    await screen.findByLabelText(t('food.fasting.startedAt'));
    await user.click(screen.getByRole('button', { name: t('action.cancel') }));
    await waitFor(() => expect(screen.queryByLabelText(t('food.fasting.startedAt'))).toBeNull());
    expect(focused()).not.toBe(document.body);
  });
});

// F-031 is off in every build, so SCR-068 is rendered directly.
describe('SCR-068 routine focus', () => {
  test('opening, cancelling and saving the form focus the heading of the shown view', async () => {
    clearPendingStore();
    const context = {
      data: fakeFood(),
      accountId: OWNER,
      nav: {},
      today: '2026-12-08' as CivilDate,
      zone: 'Europe/Bucharest' as IanaZone,
      online: true,
    } as unknown as FoodContext;
    const item = {
      id: 'r1' as Uuid,
      foodName: 'Terci',
      labelEnergyValue: '300',
      energyUnit: 'kcal',
      basis: 'per_100_g',
      preparationState: 'not_stated',
      portionQuantity: '100',
      weekdays: [1],
      active: true,
      revision: 2,
    };
    const user = userEvent.setup();
    render(
      <RoutineScreen
        {...context}
        itemId={null}
        suggestions={
          {
            getRoutineSources: async () => ok({ items: [item], states: [] }),
          } as unknown as FoodSuggestions
        }
        routineItems={{ saveRoutineItem: async () => ok(item) } as unknown as FoodRoutineItems}
      />,
    );
    const edit = () => screen.findByRole('button', { name: t('food.suggestions.edit', { name: 'Terci' }) });
    const heading = (name: string) => () => screen.getByRole('heading', { level: 2, name });
    await user.click(await edit());
    await expectFocus(heading(t('food.routine.editTitle')));
    await user.click(screen.getByRole('button', { name: t('food.form.discard') }));
    await edit();
    await expectFocus(heading(t('food.routine.title')));
    await user.click(await edit());
    await user.click(screen.getByRole('button', { name: t('action.save') }));
    await edit();
    await expectFocus(heading(t('food.routine.title')));
    expect(await axeViolations()).toEqual([]);
  });
});
