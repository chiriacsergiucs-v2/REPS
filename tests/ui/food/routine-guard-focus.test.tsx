// Audit P5-23 and P5-25 on SCR-068: the form asks before a reload only with unsaved input, and the list and the form
// hand focus to each other's heading. The screen is rendered directly: F-031 is off in every build.
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test } from 'vitest';
import { t } from '@reps/i18n';
import type { FoodRoutineItems, FoodSuggestions } from '@reps/domain-food';
import type { CivilDate, IanaZone } from '@reps/shared/time';
import { RoutineScreen } from '../../../apps/web/src/domains/food/ui/RoutineScreen.tsx';
import type { FoodContext } from '../../../apps/web/src/domains/food/ui/shared.ts';
import { fakeFood, OWNER } from '../../find-it/fakes/food.ts';

const context = {
  data: fakeFood(),
  accountId: OWNER,
  nav: {},
  today: '2026-12-08' as CivilDate,
  zone: 'Europe/Bucharest' as IanaZone,
  online: true,
} as unknown as FoodContext;

const reloadAsked = () => !fireEvent(window, new Event('beforeunload', { cancelable: true }));

describe('SCR-068 routine form', () => {
  test('opening focuses the form heading, typed input holds a reload, discarding returns to the list', async () => {
    const user = userEvent.setup();
    render(
      <RoutineScreen
        {...context}
        itemId={null}
        suggestions={
          {
            getRoutineSources: async () => ({ ok: true, value: { items: [], states: [] } }),
          } as unknown as FoodSuggestions
        }
        routineItems={{} as FoodRoutineItems}
      />,
    );
    await user.click(await screen.findByRole('button', { name: t('food.routine.add') }));
    const form = screen.getByRole('heading', { level: 2, name: t('food.routine.add') });
    await waitFor(() => expect(document.activeElement).toBe(form));
    expect(reloadAsked()).toBe(false);
    await user.type(screen.getByRole('textbox', { name: t('food.form.name') }), 'Terci');
    expect(reloadAsked()).toBe(true);

    await user.click(screen.getByRole('button', { name: t('food.form.discard') }));

    const list = screen.getByRole('heading', { level: 2, name: t('food.routine.title') });
    await waitFor(() => expect(document.activeElement).toBe(list));
    expect(reloadAsked()).toBe(false);
  });
});
