// Audit P5-23: the routine editor (SCR-068) warns before a reload over typed input. F-031 is not selected, so no route
// reaches the screen and it is rendered on its own; the in-app question is checked through
// the guard registry the app router uses.
import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test, vi } from 'vitest';
import { t } from '@reps/i18n';
import { ok } from '@reps/shared/result';
import type { CivilDate } from '@reps/shared/time';
import { LeaveGuardContext, type LeaveGuard } from '../../../apps/web/src/ui-kit/LeaveGuard.tsx';
import { RoutineScreen } from '../../../apps/web/src/domains/food/ui/RoutineScreen.tsx';
import { CLIENT } from '../setup.tsx';
import '../modules/food.ts';

const reloadAsked = () => !fireEvent(window, new Event('beforeunload', { cancelable: true }));

test('an untouched form does not warn; typed input does', async () => {
  const user = userEvent.setup();
  // Only what the empty editor reads; the rest of the screen context is not touched before a save.
  const props = {
    accountId: CLIENT.id,
    today: '2026-12-08' as CivilDate,
    online: true,
    itemId: null,
    routineItems: { saveRoutineItem: vi.fn() },
    suggestions: { getRoutineSources: async () => ok({ items: [] }) },
  } as unknown as Parameters<typeof RoutineScreen>[0];
  let guard: LeaveGuard | undefined;
  const registry = {
    register: (next: LeaveGuard) => {
      guard = next;
      return () => undefined;
    },
  };
  render(
    <LeaveGuardContext.Provider value={registry}>
      <RoutineScreen {...props} />
    </LeaveGuardContext.Provider>,
  );
  await user.click(await screen.findByRole('button', { name: t('food.routine.add') }));
  expect(reloadAsked()).toBe(false);
  await user.type(screen.getByRole('textbox', { name: t('food.form.name') }), 'Terci');
  expect(reloadAsked()).toBe(true);
  const proceed = vi.fn();
  expect(guard?.dirty()).toBe(true);
  act(() => guard?.ask(proceed));
  expect(await screen.findByRole('alertdialog')).toBeTruthy();
  expect(proceed).not.toHaveBeenCalled();
});
