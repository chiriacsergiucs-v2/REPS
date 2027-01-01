// The eight additional client-home widgets of SCR-010 (F-098, ADR-033, Task 763; spec 5.5 "added"; AC-F098-06): Nutrients
// against targets, Energy over 7 days, Repeat a recent entry, Add energy, Estimated 1RM, Plate calculator, Exercise
// reminders and Recent trainer notes. Each reads only what the spec names for it and loads, empties and fails on its own:
// loading is a status, empty is its text, and an error shows "Încearcă din nou", which reads again. Add energy and the
// plate calculator make no read when they mount, so they have no loading or error state of their own; the plate
// calculator reads the saved equipment only when it is opened. The widgets render under the real services and router
// with the in-memory fakes; the series read of the 7-day chart is replaced at the food domain package.
import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { t } from '@reps/i18n';
import { err, ok } from '@reps/shared/result';
import type { Uuid } from '@reps/shared/ids';
import type { Instant } from '@reps/shared/time';
import { tWidgets } from '../../../packages/i18n/src/ro-widgets.ts';
import {
  Estimated1RM,
  ExerciseReminders,
  NutrientsVsTargets,
  PlateShortcut,
  QuickEnergy,
  RecentTrainerNotes,
  RepeatRecent,
  WeekCalories,
} from '../../../apps/web/src/app/dashboard/widgets-more.tsx';
import { href, RouterProvider } from '../../../apps/web/src/app/router.tsx';
import { defaultData } from '../../../apps/web/src/app/production-services.ts';
import { ServicesProvider, type AppData } from '../../../apps/web/src/app/services.tsx';
import { fakeCoaching, note } from '../fakes/coaching.ts';
import { fakeFood } from '../fakes/food.ts';
import { fakeIdentity } from '../fakes/identity.ts';
import { fakeStrength } from '../fakes/strength.ts';
import { ToastProvider, ToastRegion } from '../../../apps/web/src/ui-kit/index.ts';
import { CLIENT } from '../setup.tsx';
import { ZONE } from '../strength/strength-render.tsx';
import '../modules/home.ts';

const series = vi.hoisted(() => ({ getDailySeries: vi.fn(), getNutrientSeries: vi.fn() }));
vi.mock('@reps/domain-food', async (original) => ({
  ...(await original<Record<string, unknown>>()),
  foodSeriesReads: series,
}));

const NOW = '2026-12-08T10:00:00.000Z' as Instant;

beforeEach(() => {
  series.getDailySeries.mockReset().mockImplementation(async () => ok([]));
});
afterEach(() => vi.restoreAllMocks());

function world() {
  return {
    food: fakeFood(),
    strength: fakeStrength(),
    coaching: fakeCoaching({ me: CLIENT.id, role: 'client' }),
  };
}
type World = ReturnType<typeof world>;

function mount(ui: ReactElement, w: World, now: () => Instant = () => NOW) {
  window.history.replaceState(null, '', href('/jurnal'));
  const data: AppData = {
    ...defaultData,
    identity: fakeIdentity(),
    food: w.food,
    strength: w.strength,
    coaching: w.coaching,
    zone: ZONE,
  };
  return render(
    <ServicesProvider value={{ now, account: CLIENT, data }}>
      <ToastProvider routeKey="/jurnal">
        <RouterProvider>{ui}</RouterProvider>
      </ToastProvider>
    </ServicesProvider>,
  );
}

type Fn = (...args: unknown[]) => unknown;
/** Counts the calls of one read of a fake and lets a test replace it (hold, fail); restoring brings back the counting read. */
function readOf(target: object, method: string) {
  const owner = target as Record<string, Fn>;
  const real = (owner[method] as Fn).bind(target);
  let count = 0;
  owner[method] = (...args) => {
    count += 1;
    return real(...args);
  };
  return {
    spy: (impl: Fn) => vi.spyOn(owner, method).mockImplementation(impl as never),
    calls: () => count,
  };
}
const never = () => new Promise<never>(() => undefined);

function states(
  name: string,
  setup: {
    ui: () => ReactElement;
    read: (w: World) => { spy: (impl: Fn) => { mockRestore: () => void }; calls: () => number };
    emptyText: string;
  },
) {
  test(`${name} loading: a status while the read has not answered`, () => {
    const w = world();
    setup.read(w).spy(never);
    mount(setup.ui(), w);
    expect(screen.getByRole('status')).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText(setup.emptyText)).toBeNull();
  });
  test(`${name} empty: its text`, async () => {
    const w = world();
    mount(setup.ui(), w);
    expect(await screen.findByText(setup.emptyText)).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });
  test(`${name} error: "Încearcă din nou" reads again and the widget recovers`, async () => {
    const w = world();
    const read = setup.read(w);
    const failing = read.spy(async () => err({ kind: 'offline' }));
    mount(setup.ui(), w);
    expect((await screen.findByRole('alert')).textContent).toBe(t('error.generic'));
    const before = read.calls();
    failing.mockRestore();
    await userEvent.click(screen.getByRole('button', { name: t('action.retry') }));
    expect(await screen.findByText(setup.emptyText)).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(read.calls()).toBeGreaterThan(before);
  });
}

describe('F-094 F-095 Nutrients against targets', () => {
  states('Nutrients', {
    ui: () => <NutrientsVsTargets />,
    read: (w) => readOf(w.food, 'getNutrientTargets'),
    emptyText: tWidgets('widgets.nutrients.empty'),
  });
  test('empty offers "Setează ținte" to the goals screen and reads only the targets', async () => {
    const w = world();
    mount(<NutrientsVsTargets />, w);
    const link = await screen.findByRole('link', { name: tWidgets('widgets.nutrients.set') });
    expect(link.getAttribute('href')).toBe(href('/mancare/obiective'));
    expect(new Set(w.food.calls.map((c) => c.name))).toEqual(new Set(['getNutrientTargets']));
  });
});

describe('F-017 Energy over 7 days', () => {
  states('Week calories', {
    ui: () => <WeekCalories />,
    read: () => ({
      spy: (impl) => {
        series.getDailySeries.mockImplementationOnce(impl as never);
        return { mockRestore: () => undefined };
      },
      calls: () => series.getDailySeries.mock.calls.length,
    }),
    emptyText: tWidgets('widgets.week.empty'),
  });
  test('it reads the daily series of the last 7 days and nothing of the day or the targets', async () => {
    const w = world();
    mount(<WeekCalories />, w);
    await screen.findByText(tWidgets('widgets.week.empty'));
    expect(series.getDailySeries).toHaveBeenCalledWith('2026-12-02', '2026-12-08');
    expect(w.food.calls).toEqual([]);
  });
  test('with logged energy it draws the chart named by the widget title, with its text table', async () => {
    series.getDailySeries.mockImplementation(async () =>
      ok([
        {
          totals: { journalDate: '2026-12-07', lines: [{ unit: 'kcal', totalUnrounded: '1850', entryCount: 2 }] },
          macros: { journalDate: '2026-12-07', lines: [] },
        },
      ]),
    );
    mount(<WeekCalories />, world());
    expect(await screen.findByRole('table', { name: tWidgets('widgets.week.title') })).toBeTruthy();
    expect(screen.queryByText(tWidgets('widgets.week.empty'))).toBeNull();
  });
});

describe('F-032 Repeat a recent entry', () => {
  states('Repeat recent', {
    ui: () => <RepeatRecent />,
    read: (w) => readOf(w.food, 'getFoodDay'),
    emptyText: tWidgets('widgets.repeat.empty'),
  });
  test("it offers the newest entry of today by name and reads only today's food day", async () => {
    const w = world();
    w.food.seed({ journalDate: '2026-12-08', energyValue: '90', foodName: 'Iaurt natural' });
    mount(<RepeatRecent />, w);
    expect(
      await screen.findByRole('button', { name: tWidgets('widgets.repeat.action', { food: 'Iaurt natural' }) }),
    ).toBeTruthy();
    expect(w.food.calls.map((c) => c.name)).toEqual(['getFoodDay']);
    expect(w.food.calls[0]?.payload).toBe('2026-12-08');
  });
});

describe('F-032 F-017 what a widget shows after use and past midnight', () => {
  const entry = { journalDate: '2026-12-08', energyValue: '90', foodName: 'Iaurt natural' } as const;
  test('a repeat says how many entries it saved', async () => {
    const w = world();
    w.food.seed(entry);
    mount(
      <>
        <RepeatRecent />
        <ToastRegion />
      </>,
      w,
    );
    const user = userEvent.setup();
    await user.click(
      await screen.findByRole('button', { name: tWidgets('widgets.repeat.action', { food: 'Iaurt natural' }) }),
    );
    fireEvent.change(screen.getByLabelText(t('food.repeat.date')), { target: { value: '2026-12-09' } });
    await user.click(screen.getByRole('button', { name: t('food.repeat.add') }));
    await user.click(screen.getByRole('button', { name: t('food.repeat.confirm') }));
    expect(await screen.findByText(t('food.repeat.savedOne'))).toBeTruthy();
  });

  test("the next day it reads that day, not yesterday's", async () => {
    let now = NOW;
    const w = world();
    w.food.seed(entry);
    mount(<RepeatRecent />, w, () => now);
    await screen.findByRole('button', { name: tWidgets('widgets.repeat.action', { food: 'Iaurt natural' }) });
    now = '2026-12-09T10:00:00.000Z' as Instant;
    fireEvent.focus(window);
    expect(await screen.findByText(tWidgets('widgets.repeat.empty'))).toBeTruthy();
  });
});

describe('F-033 Add energy', () => {
  test('it is a link to the energy form of today and makes no read', async () => {
    const w = world();
    mount(<QuickEnergy />, w);
    const link = screen.getByRole('link', { name: tWidgets('widgets.energy.action') });
    expect(link.getAttribute('href')).toBe(href('/mancare/energie?data=2026-12-08'));
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(w.food.calls).toEqual([]);
    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

describe('F-055 Estimated 1RM', () => {
  test('with no exercise chosen it asks for one and makes no read', async () => {
    const w = world();
    const read = readOf(w.strength, 'listExerciseSessions');
    mount(<Estimated1RM exerciseId={undefined} />, w);
    expect(screen.getByText(tWidgets('widgets.oneRm.unset'))).toBeTruthy();
    expect(read.calls()).toBe(0);
  });
  const chosen = (w: World) => w.strength.seedExercise('Împins la piept');
  const pick = (w: World) => <Estimated1RM exerciseId={chosen(w).id} />;
  test('loading is a status', () => {
    const w = world();
    readOf(w.strength, 'listExerciseSessions').spy(never);
    mount(pick(w), w);
    expect(screen.getByRole('status')).toBeTruthy();
  });
  test('an exercise with no confirmed set says so', async () => {
    const w = world();
    mount(pick(w), w);
    expect(await screen.findByText(tWidgets('widgets.oneRm.none'))).toBeTruthy();
  });
  test('an error shows "Încearcă din nou", which reads again and recovers', async () => {
    const w = world();
    const read = readOf(w.strength, 'listExerciseSessions');
    const failing = read.spy(async () => err({ kind: 'offline' }));
    mount(pick(w), w);
    expect((await screen.findByRole('alert')).textContent).toBe(t('error.generic'));
    failing.mockRestore();
    await userEvent.click(screen.getByRole('button', { name: t('action.retry') }));
    expect(await screen.findByText(tWidgets('widgets.oneRm.none'))).toBeTruthy();
    expect(read.calls()).toBeGreaterThan(0);
  });
  test('the best estimate of the chosen exercise is shown with its model and version; the other exercise is ignored', async () => {
    const w = world();
    const bench = chosen(w);
    const row = w.strength.seedExercise('Ramat cu haltera');
    w.strength.seedSession({
      date: '2026-12-07',
      sets: [
        { exercise: bench, load: '100', unit: 'kg', reps: 5 },
        { exercise: row, load: '200', unit: 'kg', reps: 5 },
      ],
    });
    mount(<Estimated1RM exerciseId={bench.id} />, w);
    expect(await screen.findByText('116,67 kg')).toBeTruthy();
    expect(screen.getByText(t('exerciseHistory.estimate', { model: 'Epley', version: 'v1' }))).toBeTruthy();
    expect(screen.queryByText(/233/)).toBeNull();
  });
});

describe('F-051 Plate calculator', () => {
  test('it makes no read until it is opened, then reads the saved equipment and opens the plate dialog', async () => {
    const w = world();
    const read = readOf(w.strength, 'equipment');
    mount(<PlateShortcut />, w);
    expect(screen.queryByRole('status')).toBeNull();
    expect(read.calls()).toBe(0);
    await userEvent.click(screen.getByRole('button', { name: tWidgets('widgets.plates.action') }));
    expect(await screen.findByRole('dialog')).toBeTruthy();
    expect(read.calls()).toBe(1);
  });
  test('a failed equipment read opens no empty form (it would save revision 0); Retry opens the dialog', async () => {
    const w = world();
    const failing = readOf(w.strength, 'equipment').spy(async () => err({ kind: 'offline' }));
    mount(<PlateShortcut />, w);
    await userEvent.click(screen.getByRole('button', { name: tWidgets('widgets.plates.action') }));
    expect((await screen.findByRole('alert')).textContent).toBe(t('error.generic'));
    expect(screen.queryByRole('dialog')).toBeNull();
    failing.mockRestore();
    await userEvent.click(screen.getByRole('button', { name: t('action.retry') }));
    expect(await screen.findByRole('dialog')).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

describe('F-056 Exercise reminders', () => {
  states('Exercise reminders', {
    ui: () => <ExerciseReminders />,
    read: (w) => readOf(w.strength, 'reminders'),
    emptyText: tWidgets('widgets.reminders.empty'),
  });
  test('it lists the exercise name with the reminder text and skips a deleted reminder', async () => {
    const w = world();
    const bench = w.strength.seedExercise('Împins la piept');
    const row = w.strength.seedExercise('Ramat cu haltera');
    w.strength.reminderList.push(
      { exerciseId: bench.id, body: 'Coatele lipite', revision: 1, deletedAt: null },
      { exerciseId: row.id, body: 'Nu mai e valabil', revision: 2, deletedAt: NOW },
    );
    mount(<ExerciseReminders />, w);
    const item = (await screen.findByText('Împins la piept')).closest('li') as HTMLElement;
    expect(within(item).getByText(/Coatele lipite/)).toBeTruthy();
    expect(screen.queryByText(/Nu mai e valabil/)).toBeNull();
  });
});

describe('F-022 Recent trainer notes', () => {
  states('Recent notes', {
    ui: () => <RecentTrainerNotes />,
    read: (w) => readOf(w.coaching, 'listUnreadNotes'),
    emptyText: tWidgets('widgets.notes.empty'),
  });
  test('a failed read of one session notes is an error, never "no notes"', async () => {
    const w = world();
    w.coaching.listUnreadNotes = async () => ok([{ sessionId: '7e000000-0000-4000-8000-000000000001' }]) as never;
    w.coaching.listSessionNotes = async () => err({ kind: 'offline' }) as never;
    mount(<RecentTrainerNotes />, w);
    expect((await screen.findByRole('alert')).textContent).toBe(t('error.generic'));
    expect(screen.queryByText(tWidgets('widgets.notes.empty'))).toBeNull();
  });
  test('it shows the newest note of each session with unread notes, by author, and opens the session', async () => {
    const w = world();
    const bench = w.strength.seedExercise('Împins la piept');
    const session = w.strength.seedSession({
      date: '2026-12-07',
      sets: [{ exercise: bench, load: '100', unit: 'kg', reps: 5 }],
    });
    w.coaching.notes.push(
      note({ sessionId: session.id as Uuid, body: 'Prima notă', authorName: 'Alex' }),
      note({ sessionId: session.id as Uuid, body: 'Nota cea nouă', authorName: 'Alex' }),
    );
    mount(<RecentTrainerNotes />, w);
    expect(
      await screen.findByText(tWidgets('widgets.notes.item', { author: 'Alex', body: 'Nota cea nouă' })),
    ).toBeTruthy();
    expect(screen.queryByText(/Prima notă/)).toBeNull();
    expect(screen.getByRole('link', { name: tWidgets('widgets.notes.open') }).getAttribute('href')).toBe(
      href(`/antrenamente/sesiune/${session.id}`),
    );
    expect(new Set(w.coaching.calls.map((c) => c.name))).toEqual(new Set(['listUnreadNotes', 'listSessionNotes']));
  });
});
