// SCR-010 edit mode (audit batch B036, P5-73): removing the last widget takes its "Remove" button with it; focus goes
// to the first control under the list, never to the page.
import { screen, waitFor, within } from '@testing-library/react';
import { IDBFactory } from 'fake-indexeddb';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { closeDeviceStore } from '../../../apps/web/src/platform/device-store/index.ts';
import { t } from '@reps/i18n';
import { tWidgets } from '../../../packages/i18n/src/ro-widgets.ts';
import type { Instant } from '@reps/shared/time';
import { fakeIdentity } from '../fakes/identity.ts';
import { fakeStrength } from '../fakes/strength.ts';
import { WIDTHS } from '../setup.tsx';
import { renderStrength, resetStrength } from '../strength/strength-render.tsx';

beforeEach(() => {
  Object.defineProperty(globalThis, 'indexedDB', { configurable: true, value: new IDBFactory() });
});

afterEach(async () => {
  await resetStrength();
  await closeDeviceStore();
});

describe.each(WIDTHS)('SCR-010 edit mode, last widget at %i px', (width) => {
  test('removing the only widget leaves focus on the first edit control', async () => {
    const identity = fakeIdentity();
    identity.layouts.client_home = {
      surface: 'client_home',
      layout: {
        version: 1,
        surface: 'client_home',
        widgets: [{ id: 'food_today', type: 'food_today', size: 'M', config: {} }],
      },
      revision: 1,
      updatedAt: '2026-12-08T09:00:00.000Z' as Instant,
    };
    const { user } = renderStrength({ route: '/jurnal', width, strength: fakeStrength(), data: { identity } });
    await user.click(await screen.findByRole('button', { name: t('dashboard.edit') }));
    const food = await screen.findByRole('group', { name: t('journal.food.heading') });
    await user.click(
      within(food).getByRole('button', {
        name: tWidgets('dashboard.action', {
          action: tWidgets('dashboard.remove'),
          widget: t('journal.food.heading'),
        }),
      }),
    );
    expect(screen.queryByRole('group')).toBeNull();
    expect(screen.getByRole('button', { name: tWidgets('dashboard.add') })).toBeTruthy();
    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getByRole('button', { name: tWidgets('dashboard.undo') })),
    );
  });
});
