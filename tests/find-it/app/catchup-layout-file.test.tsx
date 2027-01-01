// Task 913 (F-098, ADR-054), web: the exported layout file imports back to the same widgets; a saved layout with a
// widget this build does not offer is used without it, and that is said.
import { screen, waitFor, within } from '@testing-library/react';
import { IDBFactory } from 'fake-indexeddb';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { closeDeviceStore } from '../../../apps/web/src/platform/device-store/index.ts';
import { t } from '@reps/i18n';
import { tWidgets } from '../../../packages/i18n/src/ro-widgets.ts';
import type { Uuid } from '@reps/shared/ids';
import type { Instant } from '@reps/shared/time';
import { fakeIdentity, type FakeIdentity } from '../fakes/identity.ts';
import { fakeStrength } from '../fakes/strength.ts';
import { renderStrength, resetStrength } from '../strength/strength-render.tsx';
import '../modules/home.ts';
import '../modules/strength.ts';

beforeEach(() => {
  Object.defineProperty(globalThis, 'indexedDB', { configurable: true, value: new IDBFactory() });
});
afterEach(async () => {
  vi.restoreAllMocks();
  Reflect.deleteProperty(URL, 'createObjectURL');
  Reflect.deleteProperty(URL, 'revokeObjectURL');
  await resetStrength();
  await closeDeviceStore();
});

const action = (name: string, widget: string) => tWidgets('dashboard.action', { action: name, widget });
const widgetNames = () =>
  screen
    .getAllByRole('group')
    .map((g) => g.getAttribute('aria-label'))
    .filter(Boolean);

async function openLayouts(identity: FakeIdentity) {
  const { user } = renderStrength({ route: '/jurnal', width: 390, strength: fakeStrength(), data: { identity } });
  await user.click(await screen.findByRole('button', { name: t('dashboard.edit') }));
  await screen.findByRole('group', { name: t('journal.food.heading') });
  const sheet = async () => {
    await user.click(screen.getByRole('button', { name: tWidgets('dashboard.layouts') }));
    return screen.findByRole('dialog', { name: tWidgets('dashboard.layouts') });
  };
  return { user, sheet };
}

test('the downloaded file imports back to the same widgets', async () => {
  let blob: Blob | undefined;
  Object.defineProperty(URL, 'createObjectURL', {
    configurable: true,
    value: (value: Blob) => {
      blob = value;
      return 'blob:layout';
    },
  });
  Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: () => undefined });
  let downloaded = '';
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
    downloaded = this.download;
  });
  const { user, sheet } = await openLayouts(fakeIdentity());
  const before = widgetNames();
  const first = await sheet();
  await user.click(within(first).getByRole('button', { name: tWidgets('dashboard.file.export') }));
  expect(downloaded).toBe('reps-aranjament.json');
  const text = await (blob as Blob).text();
  await user.click(within(first).getByRole('button', { name: t('action.close') }));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

  await user.click(
    screen.getByRole('button', { name: action(tWidgets('dashboard.remove'), t('journal.food.heading')) }),
  );
  expect(widgetNames()).not.toEqual(before);

  const again = await sheet();
  await user.upload(
    within(again).getByLabelText(tWidgets('dashboard.file.import'), { selector: 'input' }),
    new File([text], 'reps-aranjament.json', { type: 'application/json' }),
  );
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(screen.getByText(tWidgets('dashboard.file.imported'))).toBeTruthy();
  await waitFor(() => expect(widgetNames()).toEqual(before));
});

test('a saved layout with a widget this build does not offer is used without it', async () => {
  const identity = fakeIdentity();
  identity.named = [
    {
      id: '00000000-0000-4000-8000-000000000001' as Uuid,
      surface: 'client_home',
      name: 'Veche',
      layout: {
        version: 1,
        surface: 'client_home',
        widgets: [
          { id: 'not_a_widget', type: 'not_a_widget', size: 'S', config: {} },
          { id: 'workout_start', type: 'workout_start', size: 'M', config: {} },
        ],
      },
      revision: 1,
      updatedAt: '2026-12-08T09:00:00.000Z' as Instant,
    },
  ];
  const { user, sheet } = await openLayouts(identity);
  const dialog = await sheet();
  await user.click(
    await within(dialog).findByRole('button', { name: action(tWidgets('dashboard.layouts.use'), 'Veche') }),
  );
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(screen.getByText(tWidgets('dashboard.droppedOne', { widgets: t('dashboard.unknownWidget') }))).toBeTruthy();
  expect(widgetNames()).toEqual([t('journal.workout.heading')]);
});
