// A chunk of the additional client-home widgets that does not load (F-098, Task 763; AC-F098-06, AC-F098-08): the base
// widgets stay usable, no error escapes, and the stored layout is never read, because it may hold widgets this code
// cannot name and dropping them would lose them on the next save. The widgets, the workout card and the food section
// show as in the default layout; "Personalizează" is not offered while the registry is incomplete.
import { screen, within } from '@testing-library/react';
import { IDBFactory } from 'fake-indexeddb';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { t } from '@reps/i18n';
import type { Instant } from '@reps/shared/time';
import { closeDeviceStore } from '../../../apps/web/src/platform/device-store/index.ts';
import { fakeCoaching } from '../fakes/coaching.ts';
import { fakeFood } from '../fakes/food.ts';
import { fakeIdentity } from '../fakes/identity.ts';
import { fakeStrength } from '../fakes/strength.ts';
import { CLIENT, WIDTHS } from '../setup.tsx';
import { renderStrength, resetStrength } from '../strength/strength-render.tsx';

import { vi } from 'vitest';
import '../modules/home.ts';
import '../modules/strength.ts';
vi.mock('../../../apps/web/src/app/dashboard/client-home-more.tsx', () => {
  throw new Error('the chunk did not load');
});

beforeEach(() => {
  Object.defineProperty(globalThis, 'indexedDB', { configurable: true, value: new IDBFactory() });
});
afterEach(async () => {
  await resetStrength();
  await closeDeviceStore();
});

describe.each(WIDTHS)('SCR-010 with a failed widgets chunk at %i px', (width) => {
  test('the base widgets stay usable, no error shows, and the stored layout is never read', async () => {
    const identity = fakeIdentity();
    identity.layouts.client_home = {
      surface: 'client_home',
      layout: {
        version: 1,
        surface: 'client_home',
        widgets: [
          { id: 'workout_start', type: 'workout_start', size: 'M', config: {} },
          { id: 'quick_energy', type: 'quick_energy', size: 'S', config: {} },
          { id: 'food_today', type: 'food_today', size: 'M', config: {} },
        ],
      },
      revision: 6,
      updatedAt: '2026-12-08T09:00:00.000Z' as Instant,
    };
    renderStrength({
      route: '/jurnal',
      width,
      strength: fakeStrength(),
      data: { identity, food: fakeFood(), coaching: fakeCoaching({ me: CLIENT.id, role: 'client' }) },
    });
    const food = await screen.findByRole('region', { name: t('journal.food.heading') });
    const workout = screen.getByRole('region', { name: t('journal.workout.heading') });
    expect(await within(workout).findByRole('button', { name: t('journal.startWorkout') })).toBeTruthy();
    expect(food).toBeTruthy();
    // The default order stays (food, then workout), not the stored one, and nothing is dropped or reported.
    const titles = screen.getAllByRole('region').map((s) => within(s).getByRole('heading', { level: 2 }).textContent);
    expect(titles).toEqual([t('journal.food.heading'), t('journal.workout.heading')]);
    expect(identity.calls).not.toContain('getDashboardLayout');
    expect(screen.queryByRole('button', { name: t('dashboard.edit') })).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText(/Am scos/)).toBeNull();
    expect(identity.layoutSaves).toEqual([]);
  });
});
