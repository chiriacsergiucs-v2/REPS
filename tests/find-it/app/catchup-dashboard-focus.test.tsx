// A11y focus wiring of dashboard edit mode (test-gaps "A11y focus"): entering, leaving and adding. Focus after a move
// and a remove is in dashboard-edit.test.tsx.
import { screen, waitFor, within } from '@testing-library/react';
import { IDBFactory } from 'fake-indexeddb';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { closeDeviceStore } from '../../../apps/web/src/platform/device-store/index.ts';
import { t } from '@reps/i18n';
import { tWidgets } from '../../../packages/i18n/src/ro-widgets.ts';
import { fakeIdentity } from '../fakes/identity.ts';
import { fakeStrength } from '../fakes/strength.ts';
import { WIDTHS } from '../setup.tsx';
import { renderStrength, resetStrength } from '../strength/strength-render.tsx';
import '../modules/home.ts';
import '../modules/strength.ts';

beforeEach(() => {
  Object.defineProperty(globalThis, 'indexedDB', { configurable: true, value: new IDBFactory() });
});

afterEach(async () => {
  await resetStrength();
  await closeDeviceStore();
});

const FOOD = () => t('journal.food.heading');
const focusedGroup = () => document.activeElement?.closest('[role="group"]')?.getAttribute('aria-label');

describe.each(WIDTHS)('dashboard edit focus at %i px', (width) => {
  const open = () =>
    renderStrength({ route: '/jurnal', width, strength: fakeStrength(), data: { identity: fakeIdentity() } });

  test.each(['dashboard.done', 'dashboard.cancel'] as const)(
    'edit mode focuses the first toolbar; %s returns the focus to "Personalizează"',
    async (leave) => {
      const { user } = open();
      await user.click(await screen.findByRole('button', { name: t('dashboard.edit') }));
      await screen.findByRole('group', { name: FOOD() });
      await waitFor(() => expect(focusedGroup()).toBe(FOOD()));
      await user.click(screen.getByRole('button', { name: tWidgets(leave) }));
      await waitFor(() =>
        expect(document.activeElement).toBe(screen.getByRole('button', { name: t('dashboard.edit') })),
      );
    },
  );

  test("adding a widget focuses the new widget's toolbar", async () => {
    const { user } = open();
    await user.click(await screen.findByRole('button', { name: t('dashboard.edit') }));
    const food = await screen.findByRole('group', { name: FOOD() });
    await user.click(
      within(food).getByRole('button', {
        name: tWidgets('dashboard.action', { action: tWidgets('dashboard.remove'), widget: FOOD() }),
      }),
    );
    await user.click(screen.getByRole('button', { name: tWidgets('dashboard.add') }));
    const sheet = await screen.findByRole('dialog', { name: tWidgets('dashboard.add') });
    await user.click(within(sheet).getByRole('button', { name: FOOD() }));
    await waitFor(() => expect(focusedGroup()).toBe(FOOD()));
  });
});
