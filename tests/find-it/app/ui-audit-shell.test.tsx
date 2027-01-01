// UI audit 2027-01-01, shell and journal: child routes keep their tab current, the privacy notice has a contents list that
// moves focus without a history entry, the ready-made layouts sit in one sheet, and the goals widget offers to set a goal
// when there is none.
import { screen, waitFor, within } from '@testing-library/react';
import { IDBFactory } from 'fake-indexeddb';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { t } from '@reps/i18n';
import type { Decimal } from '@reps/shared/decimal';
import type { Instant } from '@reps/shared/time';
import { tWidgets } from '../../../packages/i18n/src/ro-widgets.ts';
import { closeDeviceStore } from '../../../apps/web/src/platform/device-store/index.ts';
import { fakeFood, OWNER } from '../fakes/food.ts';
import { fakeIdentity } from '../fakes/identity.ts';
import { fakeStrength } from '../fakes/strength.ts';
import { CLIENT, renderApp, WIDTHS, type Width } from '../setup.tsx';
import { renderStrength, resetStrength } from '../strength/strength-render.tsx';
import '../modules/home.ts';
import '../modules/identity.ts';
import '../modules/strength.ts';
import '../modules/coaching.ts';
import '../modules/food.ts';
import '../modules/history.ts';
import '../modules/weekly.ts';
import '../modules/consent.ts';

beforeEach(() => {
  Object.defineProperty(globalThis, 'indexedDB', { configurable: true, value: new IDBFactory() });
});

afterEach(async () => {
  await resetStrength();
  await closeDeviceStore();
});

const current = () =>
  screen
    .getAllByRole('link')
    .filter((link) => link.getAttribute('aria-current') === 'page')
    .map((link) => link.textContent);

describe.each(WIDTHS)('tabs of child routes at %i px', (width) => {
  test.each([
    ['/istoric', () => t('nav.journal')],
    ['/saptamana', () => t('nav.journal')],
    ['/invitatie', () => t('nav.connections')],
    ['/partajare', () => t('nav.food')],
    ['/cont', () => t('nav.account')],
    ['/setari/notificari', () => t('nav.account')],
  ] as const)('%s keeps its tab current', async (route, label) => {
    renderApp({ route, width, account: CLIENT });
    await waitFor(() => expect(current()).toContain(label()));
    expect(new Set(current())).toEqual(new Set([label()]));
  });
});

describe.each(WIDTHS)('privacy notice contents at %i px', (width) => {
  test('each contents row moves focus to its heading and adds no history entry', async () => {
    const { user } = renderApp({ route: '/confidentialitate', width });
    const contents = await screen.findByRole('navigation', { name: t('legal.contents') });
    const entries = window.history.length;
    for (const title of ['legal.data.title', 'legal.rights.title'] as const) {
      await user.click(within(contents).getByRole('button', { name: t(title) }));
      expect(document.activeElement).toBe(screen.getByRole('heading', { level: 2, name: t(title) }));
    }
    expect(window.history.length).toBe(entries);
    expect(window.location.pathname).toMatch(/\/confidentialitate$/);
  });
});

const home = (width: Width, food = fakeFood(), identity = fakeIdentity()) =>
  renderStrength({ route: '/jurnal', width, strength: fakeStrength(), data: { identity, food } });

describe.each(WIDTHS)('ready-made layouts at %i px', (width) => {
  test('one button opens the three layouts; choosing one closes the sheet and changes the screen', async () => {
    const { user } = home(width);
    await user.click(await screen.findByRole('button', { name: t('dashboard.edit') }));
    expect(screen.queryByRole('button', { name: tWidgets('dashboard.preset.training') })).toBeNull();
    await user.click(await screen.findByRole('button', { name: tWidgets('dashboard.presets') }));
    const sheet = await screen.findByRole('dialog', { name: tWidgets('dashboard.presets') });
    for (const name of ['daily', 'training', 'progress'] as const) {
      expect(within(sheet).getByRole('button', { name: tWidgets(`dashboard.preset.${name}`) })).toBeTruthy();
    }
    await user.click(within(sheet).getByRole('button', { name: tWidgets('dashboard.preset.training') }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() => expect(screen.queryByRole('group', { name: t('journal.food.heading') })).toBeNull());
    expect(screen.getByRole('group', { name: t('journal.workout.heading') })).toBeTruthy();
  });
});

const goalsHome = (food: ReturnType<typeof fakeFood>) => {
  const identity = fakeIdentity();
  identity.layouts.client_home = {
    surface: 'client_home',
    layout: {
      version: 1,
      surface: 'client_home',
      widgets: [
        { id: 'goals_summary', type: 'goals_summary', size: 'M', config: {} },
        { id: 'workout_start', type: 'workout_start', size: 'M', config: {} },
      ],
    },
    revision: 1,
    updatedAt: '2026-12-08T09:00:00.000Z' as Instant,
  };
  return home(390, food, identity);
};

describe('goals widget link', () => {
  test('without a goal it offers to set one', async () => {
    goalsHome(fakeFood());
    expect(await screen.findByRole('link', { name: tWidgets('widgets.goals.set') })).toBeTruthy();
    expect(screen.queryByRole('link', { name: tWidgets('widgets.goals.open') })).toBeNull();
  });

  test('with a goal it opens the goals', async () => {
    const food = fakeFood();
    food.goals.push({
      id: 'dddddddd-0000-4000-8000-000000000001' as never,
      clientId: OWNER,
      setBy: OWNER,
      energy: { value: '2000' as Decimal, unit: 'kcal' },
      proteinG: null,
      fatG: null,
      carbohydrateG: null,
      effectiveFrom: '2026-12-01' as never,
      revision: 1,
    });
    goalsHome(food);
    expect(await screen.findByRole('link', { name: tWidgets('widgets.goals.open') })).toBeTruthy();
    expect(screen.queryByRole('link', { name: tWidgets('widgets.goals.set') })).toBeNull();
  });
});
