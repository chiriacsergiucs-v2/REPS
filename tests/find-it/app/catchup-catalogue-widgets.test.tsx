// Task 912 (F-098, ADR-053) and UI audit B3, web: the nine catalogue widgets each draw loading, empty, error and ready;
// a failed read is one alert whose retry is named after its widget; the progress change and the calendar text.
import { screen, within } from '@testing-library/react';
import { IDBFactory } from 'fake-indexeddb';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { closeDeviceStore } from '../../../apps/web/src/platform/device-store/index.ts';
import type { DashboardLayoutRecord } from '../../../apps/web/src/domains/identity/index.ts';
import { formatCivilDate, pluralText, t } from '@reps/i18n';
import { tWidgets, type WidgetsKey } from '../../../packages/i18n/src/ro-widgets.ts';
import { WATER_QUICK_ML } from '@reps/domain-food/model';
import type { Decimal } from '@reps/shared/decimal';
import type { AccountId, OperationId, Uuid } from '@reps/shared/ids';
import { err, ok } from '@reps/shared/result';
import type { CivilDate, Instant } from '@reps/shared/time';
import { fakeCoaching } from '../fakes/coaching.ts';
import { fakeFood } from '../fakes/food.ts';
import { fakeIdentity } from '../fakes/identity.ts';
import { fakeStrength, type FakeStrength } from '../fakes/strength.ts';
import { CLIENT } from '../setup.tsx';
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

type Fakes = {
  food: ReturnType<typeof fakeFood>;
  strength: FakeStrength;
  coaching: ReturnType<typeof fakeCoaching>;
};

/** The client home with a stored layout of the workout card and the widget under test. */
function open(
  type: string,
  title: WidgetsKey,
  arrange: (fakes: Fakes) => void = () => {},
  size: 'S' | 'M' | 'L' = 'M',
) {
  const identity = fakeIdentity();
  const record: DashboardLayoutRecord = {
    surface: 'client_home',
    layout: {
      version: 1,
      surface: 'client_home',
      widgets: [
        { id: 'workout_start', type: 'workout_start', size: 'M', config: {} },
        { id: type, type, size, config: {} },
      ],
    },
    revision: 1,
    updatedAt: '2026-12-08T09:00:00.000Z' as Instant,
  };
  identity.layouts.client_home = record;
  const fakes: Fakes = {
    food: fakeFood(),
    strength: fakeStrength(),
    coaching: fakeCoaching({ me: CLIENT.id, role: 'client' }),
  };
  arrange(fakes);
  const view = renderStrength({
    route: '/jurnal',
    width: 390,
    strength: fakes.strength,
    data: { identity, food: fakes.food, coaching: fakes.coaching },
  });
  const region = () => screen.findByRole('region', { name: tWidgets(title) });
  return { ...view, fakes, region };
}

const never = () => new Promise<never>(() => {});
const offline = async () => err({ kind: 'offline' as const }) as never;
const isLoading = async (region: HTMLElement) =>
  expect((await within(region).findAllByText(t('state.loading'))).length).toBeGreaterThan(0);

/** One alert, a retry named after the widget, and the content once the read answers. */
async function failsThenRetries(view: ReturnType<typeof open>, title: WidgetsKey, heal: () => void) {
  const region = await view.region();
  expect(await within(region).findAllByRole('alert')).toHaveLength(1);
  const retry = within(region).getByRole('button', {
    name: t('a11y.itemAction', { action: t('action.retry'), item: tWidgets(title) }),
  });
  heal();
  await view.user.click(retry);
}

const seed = (strength: FakeStrength, ...sessions: [date: string, load: string][]) => {
  const bench = strength.seedExercise('Împins la piept');
  return sessions.map(([date, load]) =>
    strength.seedSession({ date, sets: [{ exercise: bench, load, unit: 'kg', reps: 5 }] }),
  );
};

describe('goals', () => {
  const title = 'widgets.goals.title';
  test('loading', async () => {
    const view = open('goals_summary', title, ({ food }) => void (food.getGoals = never));
    await isLoading(await view.region());
  });
  test('empty says no goal is set; ready shows the goal', async () => {
    const view = open('goals_summary', title);
    expect(await within(await view.region()).findByText(tWidgets('widgets.goals.unset'))).toBeTruthy();
    await resetStrength();
    await closeDeviceStore();
    const ready = open('goals_summary', title, ({ food }) => {
      void food.saveGoal(
        { energy: { value: '2000' as Decimal, unit: 'kcal' }, effectiveFrom: '2026-12-01' as CivilDate },
        { operationId: '20000000-0000-4000-8000-000000000001' as OperationId, accountId: CLIENT.id as AccountId },
      );
    });
    expect(
      await within(await ready.region()).findByText(tWidgets('widgets.goals.of', { goal: '2.000', unit: 'kcal' })),
    ).toBeTruthy();
  });
  test('error, then retry', async () => {
    const view = open('goals_summary', title, ({ food }) => void (food.offline = true));
    await failsThenRetries(view, title, () => (view.fakes.food.offline = false));
    expect(await within(await view.region()).findByText(tWidgets('widgets.goals.unset'))).toBeTruthy();
  });
});

describe('water', () => {
  const title = 'widgets.water.title';
  test('loading', async () => {
    const view = open('water_today', title, ({ food }) => void (food.getWaterDay = never));
    await isLoading(await view.region());
  });
  test('empty, then ready with the total after a quick add', async () => {
    const view = open('water_today', title);
    const region = await view.region();
    expect(await within(region).findByText(t('food.water.empty'))).toBeTruthy();
    const ml = String(WATER_QUICK_ML[0]);
    await view.user.click(within(region).getByRole('button', { name: t('food.water.quick', { ml }) }));
    expect(await within(region).findByText(t('food.water.total', { ml }))).toBeTruthy();
  });
  test('error, then retry', async () => {
    const view = open('water_today', title, ({ food }) => void (food.offline = true));
    await failsThenRetries(view, title, () => (view.fakes.food.offline = false));
    expect(await within(await view.region()).findByText(t('food.water.empty'))).toBeTruthy();
  });
});

describe('fasting', () => {
  const title = 'widgets.fasting.title';
  test('loading', async () => {
    const view = open('fasting', title, ({ food }) => void (food.getFasts = never));
    await isLoading(await view.region());
  });
  test('empty, then ready with an open fast', async () => {
    const view = open('fasting', title);
    const region = await view.region();
    expect(await within(region).findByText(t('food.fasting.empty'))).toBeTruthy();
    await view.user.click(within(region).getByRole('button', { name: t('food.fasting.start') }));
    expect(await within(region).findByRole('button', { name: t('food.fasting.end') })).toBeTruthy();
  });
  test('error, then retry', async () => {
    const view = open('fasting', title, ({ food }) => void (food.offline = true));
    await failsThenRetries(view, title, () => (view.fakes.food.offline = false));
    expect(await within(await view.region()).findByText(t('food.fasting.empty'))).toBeTruthy();
  });
});

describe('add food', () => {
  test('has no read: it links to adding an entry today', async () => {
    const view = open('add_food', 'widgets.addFood.title', () => {}, 'S');
    const link = await within(await view.region()).findByRole('link', { name: tWidgets('widgets.addFood.action') });
    expect(link.getAttribute('href')).toContain('2026-12-08');
  });
});

describe('last session', () => {
  const title = 'widgets.last.title';
  test('loading', async () => {
    const view = open('last_session', title, ({ strength }) => void (strength.listSessions = never));
    await isLoading(await view.region());
  });
  test('empty', async () => {
    const view = open('last_session', title);
    expect(await within(await view.region()).findByText(tWidgets('widgets.sessions.empty'))).toBeTruthy();
  });
  test('ready', async () => {
    const view = open('last_session', title, ({ strength }) => void seed(strength, ['2026-12-07', '100']));
    const region = await view.region();
    expect(await within(region).findByRole('link', { name: tWidgets('widgets.last.open') })).toBeTruthy();
    expect(within(region).getByText(formatCivilDate('2026-12-07' as CivilDate, 'dayMonth'))).toBeTruthy();
  });
  test('error, then retry', async () => {
    let read!: FakeStrength['listSessions'];
    const view = open('last_session', title, ({ strength }) => {
      read = strength.listSessions;
      strength.listSessions = offline;
    });
    await failsThenRetries(view, title, () => (view.fakes.strength.listSessions = read));
    expect(await within(await view.region()).findByText(tWidgets('widgets.sessions.empty'))).toBeTruthy();
  });
});

describe('workout calendar', () => {
  const title = 'widgets.calendar.title';
  const dayText = (key: Extract<WidgetsKey, `widgets.calendar.${'none' | 'done' | 'future'}`>, date: string) =>
    tWidgets(key, { day: formatCivilDate(date as CivilDate, 'dayMonth') });
  test('loading', async () => {
    const view = open('workout_calendar', title, ({ strength }) => void (strength.listSessions = never));
    await isLoading(await view.region());
  });
  test('an empty week counts 0; a trained, a free and a coming day are each said in text', async () => {
    const empty = open('workout_calendar', title);
    const none = await empty.region();
    expect(await within(none).findByText(dayText('widgets.calendar.none', '2026-12-07'))).toBeTruthy();
    expect(within(none).getByText('0')).toBeTruthy();
    await resetStrength();
    await closeDeviceStore();
    const view = open('workout_calendar', title, ({ strength }) => void seed(strength, ['2026-12-07', '100']));
    const region = await view.region();
    expect(await within(region).findByText(dayText('widgets.calendar.done', '2026-12-07'))).toBeTruthy();
    expect(within(region).getByText(dayText('widgets.calendar.none', '2026-12-08'))).toBeTruthy();
    expect(within(region).getByText(dayText('widgets.calendar.future', '2026-12-09'))).toBeTruthy();
    expect(within(region).getByText(pluralText(tWidgets('widgets.calendar.week'), 1))).toBeTruthy();
    // The seven days; the link to the calendar below them is a row of its own.
    expect(within(within(region).getAllByRole('list')[0] as HTMLElement).getAllByRole('listitem')).toHaveLength(7);
  });
  test('error, then retry', async () => {
    let read!: FakeStrength['listSessions'];
    const view = open('workout_calendar', title, ({ strength }) => {
      read = strength.listSessions;
      strength.listSessions = offline;
    });
    await failsThenRetries(view, title, () => (view.fakes.strength.listSessions = read));
    const lists = await within(await view.region()).findAllByRole('list');
    expect(within(lists[0] as HTMLElement).getAllByRole('listitem')).toHaveLength(7);
  });
});

describe.each([
  ['personal_records', 'widgets.records.title', 'widgets.records.empty', 'M'],
  ['exercise_progress', 'widgets.progress.title', 'widgets.sessions.empty', 'L'],
] as const)('%s reads', (type, title, emptyText, size) => {
  test('loading', async () => {
    const view = open(type, title, ({ strength }) => void (strength.listExercises = never), size);
    await isLoading(await view.region());
  });
  test('empty', async () => {
    const view = open(type, title, () => {}, size);
    expect(await within(await view.region()).findByText(tWidgets(emptyText))).toBeTruthy();
  });
  test('error, then retry', async () => {
    let read!: FakeStrength['listExercises'];
    const view = open(
      type,
      title,
      ({ strength }) => {
        read = strength.listExercises;
        strength.listExercises = offline;
      },
      size,
    );
    await failsThenRetries(view, title, () => (view.fakes.strength.listExercises = read));
    expect(await within(await view.region()).findByText(tWidgets(emptyText))).toBeTruthy();
  });
});

describe('records and progress when there are sessions', () => {
  test('records show the heaviest load of the exercise', async () => {
    const view = open(
      'personal_records',
      'widgets.records.title',
      ({ strength }) => void seed(strength, ['2026-12-01', '110'], ['2026-12-07', '100']),
    );
    const region = await view.region();
    expect(await within(region).findByRole('link', { name: 'Împins la piept' })).toBeTruthy();
    expect(within(region).getByText('110 kg')).toBeTruthy();
  });
  test('progress with one session says it is one measurement', async () => {
    const view = open(
      'exercise_progress',
      'widgets.progress.title',
      ({ strength }) => void seed(strength, ['2026-12-07', '100']),
      'L',
    );
    expect(await within(await view.region()).findByText(tWidgets('widgets.progress.one'))).toBeTruthy();
  });
  test('progress with two sessions shows the change in the period', async () => {
    const view = open(
      'exercise_progress',
      'widgets.progress.title',
      ({ strength }) => void seed(strength, ['2026-12-01', '100'], ['2026-12-07', '110']),
      'L',
    );
    // Epley: 116,67 kg then 128,33 kg.
    expect(
      await within(await view.region()).findByText(tWidgets('widgets.progress.change', { change: '+11,7 kg' })),
    ).toBeTruthy();
    const periods = within(await view.region()).getByRole('combobox', { name: tWidgets('widgets.progress.period') });
    const words = within(periods)
      .getAllByRole('option')
      .map((option) => option.textContent);
    expect(words).toEqual(['4 săptămâni', '8 săptămâni', '13 săptămâni', '26 de săptămâni', '52 de săptămâni']);
  });
});

describe('trainer note', () => {
  const title = 'widgets.note.title';
  test('loading', async () => {
    const view = open('trainer_note', title, ({ coaching }) => void (coaching.listUnreadNotes = never), 'S');
    await isLoading(await view.region());
  });
  test('empty', async () => {
    const view = open('trainer_note', title, () => {}, 'S');
    expect(await within(await view.region()).findByText(tWidgets('widgets.note.none'))).toBeTruthy();
  });
  test('ready links to the noted session', async () => {
    const view = open(
      'trainer_note',
      title,
      ({ coaching }) =>
        void (coaching.listUnreadNotes = async () =>
          ok([{ sessionId: 'eeeeeeee-0000-4000-8000-000000000009' as Uuid, unreadCount: 1 }])),
      'S',
    );
    const link = await within(await view.region()).findByRole('link', { name: tWidgets('widgets.note.open') });
    expect(link.getAttribute('href')).toContain('eeeeeeee-0000-4000-8000-000000000009');
  });
  test('error, then retry', async () => {
    let read!: Fakes['coaching']['listUnreadNotes'];
    const view = open(
      'trainer_note',
      title,
      ({ coaching }) => {
        read = coaching.listUnreadNotes;
        coaching.listUnreadNotes = offline;
      },
      'S',
    );
    await failsThenRetries(view, title, () => (view.fakes.coaching.listUnreadNotes = read));
    expect(await within(await view.region()).findByText(tWidgets('widgets.note.none'))).toBeTruthy();
  });
});
