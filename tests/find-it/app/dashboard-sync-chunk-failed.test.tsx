// The chunk-load failure path of `useDashboard.ts` (F-098, Task 758; D-481): reading a stored layout needs
// `dashboard-sync.ts`, which loads on demand. When that module fails to load, the default layout stays, nothing escapes
// (no error screen, no alert, no unhandled rejection) and nothing is saved. The failure is a rejected dynamic import,
// the case of a chunk that is not cached while the device is offline.
import { screen, waitFor, within } from '@testing-library/react';
import { IDBFactory } from 'fake-indexeddb';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { t } from '@reps/i18n';
import { tWidgets } from '../../../packages/i18n/src/ro-widgets.ts';
import type { Instant } from '@reps/shared/time';
import { closeDeviceStore } from '../../../apps/web/src/platform/device-store/index.ts';
import { fakeFood } from '../fakes/food.ts';
import { fakeIdentity } from '../fakes/identity.ts';
import { fakeStrength } from '../fakes/strength.ts';
import { WIDTHS } from '../setup.tsx';
import { renderStrength, resetStrength } from '../strength/strength-render.tsx';
import '../modules/home.ts';
import '../modules/strength.ts';

vi.mock('../../../apps/web/src/app/dashboard/dashboard-sync.ts', () => {
  throw new Error('the chunk did not load');
});

beforeEach(() => {
  Object.defineProperty(globalThis, 'indexedDB', { configurable: true, value: new IDBFactory() });
});
afterEach(async () => {
  await resetStrength();
  await closeDeviceStore();
});

describe.each(WIDTHS)('SCR-010 with a failed dashboard-sync chunk at %i px', (width) => {
  test('the default layout stays, the stored layout is read but not shown, and no error escapes', async () => {
    const identity = fakeIdentity();
    identity.layouts.client_home = {
      surface: 'client_home',
      layout: {
        version: 1,
        surface: 'client_home',
        widgets: [
          { id: 'workout_start', type: 'workout_start', size: 'M', config: {} },
          { id: 'food_today', type: 'food_today', size: 'M', config: {} },
        ],
      },
      revision: 2,
      updatedAt: '2026-12-08T09:00:00.000Z' as Instant,
    };
    const unhandled = vi.fn();
    process.on('unhandledRejection', unhandled);
    renderStrength({ route: '/jurnal', width, strength: fakeStrength(), data: { identity, food: fakeFood() } });
    await screen.findByRole('region', { name: t('journal.food.heading') });
    await waitFor(() => expect(identity.calls).toContain('getDashboardLayout'));
    await new Promise((resolve) => setTimeout(resolve, 50));
    process.off('unhandledRejection', unhandled);
    expect(unhandled).not.toHaveBeenCalled();
    // The default is the Daily Command Center (ADR-053): food first and the workout second, not the stored order.
    await screen.findByRole('region', { name: tWidgets('widgets.note.title') });
    expect(screen.getAllByRole('region').map((s) => within(s).getByRole('heading', { level: 2 }).textContent)).toEqual([
      t('journal.food.heading'),
      t('journal.workout.heading'),
      tWidgets('widgets.addFood.title'),
      tWidgets('widgets.progress.title'),
      tWidgets('widgets.note.title'),
      tWidgets('widgets.water.title'),
    ]);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryAllByRole('status').filter((status) => status.textContent)).toEqual([]);
    expect(screen.getByRole('button', { name: t('dashboard.edit') })).toBeTruthy();
    expect(identity.layoutSaves).toEqual([]);
  });
});
