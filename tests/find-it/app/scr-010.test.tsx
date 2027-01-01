// SCR-010 Journal today (screens.md; ui-tests.md §3; WP-045) at 390 and 1280 px with the in-memory food and strength
// fakes: UIAC-SCR010-01 (new account: the two first actions, no "0 kcal"), UIAC-SCR010-02 (a draft: continue, no
// start), UIAC-SCR010-04 (an unconfirmed finish: "Antrenament neconfirmat" and Retry with the same operation id, neither
// start nor continue, RV3-003), and the composed states: today's totals, the last session line, the food section
// failing alone, and start opening SCR-021. UIAC-SCR010-03: the slot holds consent's connection banner (CMP-169,
// WP-058; G-019), whose own states are in `tests/ui/consent-banner.test.tsx`. T-322 (F-098, Task 757): the sections are
// the widgets of the client-home default layout (AC-F098-01, UIAC-SCR010-05), a widget that fails leaves the others
// usable (AC-F098-06), and the fixed workout widget is one tap from landing with no Remove (AC-F098-09).
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { DashboardGrid } from '../../../apps/web/src/app/dashboard/DashboardGrid.tsx';
import { href } from '../../../apps/web/src/app/router.tsx';
import { addSet, newDraft, type WorkoutDraft } from '@reps/domain-strength';
import { t } from '@reps/i18n';
import { tWidgets } from '../../../packages/i18n/src/ro-widgets.ts';
import { defaultLayout } from '@reps/shared/dashboard';
import type { Decimal } from '@reps/shared/decimal';
import type { OperationId, Uuid } from '@reps/shared/ids';
import { err } from '@reps/shared/result';
import type { IanaZone, Instant } from '@reps/shared/time';
import { fakeFood } from '../fakes/food.ts';
import { fakeStrength, type FakeStrength } from '../fakes/strength.ts';
import { CLIENT, expectHeadingOutline, WIDTHS } from '../setup.tsx';
import { appPath, renderStrength, resetStrength, setOnline } from '../strength/strength-render.tsx';
import '../modules/home.ts';
import '../modules/identity.ts';
import '../modules/strength.ts';
import '../modules/food.ts';
import '../modules/strength.ts';

afterEach(async () => {
  setOnline(true);
  await resetStrength();
});

function draftOf(status: 'in_progress' | 'unconfirmed'): WorkoutDraft {
  const draft = newDraft({
    accountId: CLIENT.id,
    sessionId: 'aaaaaaaa-0000-4000-8000-000000000001' as Uuid,
    now: '2026-12-08T08:00:00.000Z' as Instant,
    zone: 'Europe/Bucharest' as IanaZone,
  });
  const withSet = addSet(draft, {
    id: 'aaaaaaaa-0000-4000-8000-000000000002' as Uuid,
    exerciseId: 'aaaaaaaa-0000-4000-8000-000000000003' as Uuid,
    exerciseName: 'Ramat cu bara',
    loadValue: '30' as Decimal,
    loadUnit: 'kg',
    reps: 8,
    savedAt: '2026-12-08T08:05:00.000Z' as Instant,
  });
  return status === 'unconfirmed'
    ? { ...withSet, status, finishOperationId: 'aaaaaaaa-0000-4000-8000-0000000000f1' as OperationId }
    : withSet;
}

const journal = (width: (typeof WIDTHS)[number], strength: FakeStrength, food = fakeFood()) =>
  renderStrength({ route: '/jurnal', width, strength, data: { food } });

/** SCR-010 reached in the app (from SCR-002 by the wordmark link), not at launch: a draft does not redirect (UI-D23). */
async function journalInApp(width: (typeof WIDTHS)[number], strength: FakeStrength) {
  const rendered = renderStrength({ route: '/cont', width, strength, data: { food: fakeFood() } });
  await rendered.user.click(await screen.findByRole('link', { name: t('shell.homeLink') }));
  expect(await screen.findByRole('heading', { level: 1, name: t('journal.title') })).toBeTruthy();
  return rendered;
}

describe.each(WIDTHS)('SCR-010 at %i px', (width) => {
  test('UIAC-SCR010-01 a new account finds "Adaugă mâncare" and "Începe antrenamentul" as buttons and no "0 kcal"', async () => {
    journal(width, fakeStrength());
    expect(await screen.findByRole('button', { name: t('journal.startWorkout') })).toBeTruthy();
    expect(screen.getByRole('button', { name: t('journal.addFood') })).toBeTruthy();
    expect(await screen.findByText(t('journal.food.empty'))).toBeTruthy();
    expect(screen.queryByText(/0 kcal/)).toBeNull();
    expect(screen.queryByText(/^Ultimul/)).toBeNull();
    expect(screen.getByRole('heading', { level: 1, name: t('journal.title') })).toBeTruthy();
    expect(screen.getByRole('heading', { level: 2, name: t('journal.food.heading') })).toBeTruthy();
    expect(screen.getByRole('heading', { level: 2, name: t('journal.workout.heading') })).toBeTruthy();
    expect(screen.getByText('marți, 8 dec.')).toBeTruthy();
    expect(screen.getByRole('link', { name: t('journal.seeDay') }).getAttribute('href')).toBe(
      href('/mancare/2026-12-08'),
    );
    expectHeadingOutline();
  });

  test('UIAC-SCR010-02 with a draft on the device "Continuă antrenamentul" is shown and "Începe antrenamentul" is not', async () => {
    const strength = fakeStrength();
    strength.draft = draftOf('in_progress');
    await journalInApp(width, strength);
    const resume = await screen.findByRole('link', { name: t('journal.resumeWorkout') });
    expect(resume.getAttribute('href')).toBe(href('/antrenamente/activ'));
    expect(screen.queryByRole('button', { name: t('journal.startWorkout') })).toBeNull();
    expect(screen.queryByText(t('journal.startWorkout'))).toBeNull();
  });

  test('UI-D23 a launch at /jurnal with a draft opens SCR-021 without a tap (navigation.md › Draft at launch)', async () => {
    const strength = fakeStrength();
    strength.draft = draftOf('in_progress');
    journal(width, strength);
    expect(await screen.findByText(t('active.resumed'))).toBeTruthy();
    expect(appPath()).toBe(href('/antrenamente/activ'));
    expect(screen.queryByRole('heading', { level: 1, name: t('journal.title') })).toBeNull();
  });

  test('UI-D23 a launch at /jurnal with no draft stays on SCR-010', async () => {
    journal(width, fakeStrength());
    expect(await screen.findByRole('heading', { level: 1, name: t('journal.title') })).toBeTruthy();
    expect(appPath()).toBe(href('/jurnal'));
  });

  test('UIAC-SCR010-03 T-006 after an acceptance with workouts for Alex, "Conexiune cu Alex · Partajat: antrenamente" is a status linking to SCR-033', async () => {
    // The note SCR-032 leaves in the tab session on acceptance; set after render, which starts a fresh tab.
    const { user } = renderStrength({ route: '/cont', width, strength: fakeStrength(), data: { food: fakeFood() } });
    window.sessionStorage.setItem(
      'reps.invitation.accepted',
      JSON.stringify({ relationshipId: 'r1', trainer: 'Alex', workouts: 'shared', nutrition: 'not_shared' }),
    );
    await user.click(await screen.findByRole('link', { name: t('shell.homeLink') }));
    const text = t('journal.connected', { trainer: 'Alex', categories: t('category.workouts') });
    const link = await screen.findByRole('link', { name: text });
    expect(link.closest('[role="status"]')).toBeTruthy();
    expect(link.getAttribute('href')).toBe(href('/conexiuni/antrenor/r1'));
    expectHeadingOutline();
  });

  test('UIAC-SCR010-03 with no acceptance in this tab the banner slot is empty', async () => {
    journal(width, fakeStrength());
    expect(await screen.findByRole('button', { name: t('journal.startWorkout') })).toBeTruthy();
    expect(screen.queryByText(/^Conexiune cu/)).toBeNull();
  });

  test('UIAC-SCR010-04 an unconfirmed finish shows "Antrenament neconfirmat" and "Încearcă din nou", no start or continue', async () => {
    const strength = fakeStrength();
    strength.draft = draftOf('unconfirmed');
    const { user } = await journalInApp(width, strength);
    expect(await screen.findByText(t('workouts.unconfirmedCard'))).toBeTruthy();
    expect(screen.getByText(t('workouts.unconfirmedStartBlocked'))).toBeTruthy();
    expect(screen.queryByText(t('journal.startWorkout'))).toBeNull();
    expect(screen.queryByText(t('journal.resumeWorkout'))).toBeNull();
    // Retry resends the finish with the stored operation id (D-426, BR-019); confirmed, the card offers a new start.
    await user.click(
      screen.getByRole('button', {
        name: t('a11y.itemAction', { action: t('action.retry'), item: t('journal.workout.heading') }),
      }),
    );
    expect(await screen.findByRole('button', { name: t('journal.startWorkout') })).toBeTruthy();
    expect(strength.finishCalls.map((c) => c.operationId)).toEqual(['aaaaaaaa-0000-4000-8000-0000000000f1']);
    expect(strength.draft).toBeNull();
    expect(screen.getByText(t('journal.lastSession', { date: '8 dec.', sets: '1 set' }))).toBeTruthy();
  });

  test('T-220 SM-3 row 18 D-486 the card Retry answered unauthenticated opens sign-in with the expired banner and keeps the frozen draft', async () => {
    const strength = fakeStrength();
    strength.draft = draftOf('unconfirmed');
    const { user } = await journalInApp(width, strength);
    strength.finishFault = 'unauthenticated';
    await user.click(
      await screen.findByRole('button', {
        name: t('a11y.itemAction', { action: t('action.retry'), item: t('journal.workout.heading') }),
      }),
    );
    expect(await screen.findByRole('heading', { level: 1, name: t('auth.title') })).toBeTruthy();
    expect(screen.getByText(t('auth.expired'))).toBeTruthy();
    expect(strength.finishCalls.map((c) => c.operationId)).toEqual(['aaaaaaaa-0000-4000-8000-0000000000f1']);
    expect([strength.draft?.status, strength.draft?.finishOperationId]).toEqual([
      'unconfirmed',
      'aaaaaaaa-0000-4000-8000-0000000000f1',
    ]);
  });

  test("today's logged energy and the last confirmed session are shown", async () => {
    const food = fakeFood();
    food.seed({ journalDate: '2026-12-08', energyValue: '90', foodName: 'Iaurt natural' });
    food.seed({ journalDate: '2026-12-07', energyValue: '500', foodName: 'Paste' });
    const strength = fakeStrength();
    const row = strength.seedExercise('Ramat cu bara');
    strength.seedSession({
      date: '2026-12-07',
      sets: [
        { exercise: row, load: '30', unit: 'kg', reps: 8 },
        { exercise: row, load: '30', unit: 'kg', reps: 10 },
        { exercise: row, load: '30', unit: 'kg', reps: 10 },
      ],
    });
    journal(width, strength, food);
    expect(
      await screen.findByText(t('food.day.total', { kcal: '90', entries: '1 intrare' }), { exact: false }),
    ).toBeTruthy();
    expect(await screen.findByText(t('journal.lastSession', { date: '7 dec.', sets: '3 seturi' }))).toBeTruthy();
    expect(screen.queryByText(t('journal.food.empty'))).toBeNull();
  });

  test('a failing food section shows the error with Retry while the workout section stays usable', async () => {
    const food = fakeFood();
    food.getFoodDay = async () => err({ kind: 'unauthenticated' });
    journal(width, fakeStrength(), food);
    expect(await screen.findByText(t('error.generic'))).toBeTruthy();
    expect(
      screen.getByRole('button', {
        name: t('a11y.itemAction', { action: t('action.retry'), item: t('journal.food.heading') }),
      }),
    ).toBeTruthy();
    expect(await screen.findByRole('button', { name: t('journal.startWorkout') })).toBeTruthy();
  });

  test('"Începe antrenamentul" starts a draft and opens SCR-021', async () => {
    const strength = fakeStrength();
    const { user } = journal(width, strength);
    await user.click(await screen.findByRole('button', { name: t('journal.startWorkout') }));
    await waitFor(() => expect(appPath()).toBe(href('/antrenamente/activ')));
    expect(strength.draft?.sessionDate).toBe('2026-12-08');
  });
});

describe.each(WIDTHS)('T-322 SCR-010 default layout at %i px', (width) => {
  test('UIAC-SCR010-05 AC-F098-01 a new account sees the food section with "Adaugă mâncare" before the workout card', async () => {
    journal(width, fakeStrength());
    const start = await screen.findByRole('button', { name: t('journal.startWorkout') });
    // The default layout is the Daily Command Center (ADR-053); its later widgets arrive with the second chunk.
    await screen.findByRole('region', { name: tWidgets('widgets.note.title') });
    const sections = screen.getAllByRole('region');
    expect(sections.map((section) => within(section).getByRole('heading', { level: 2 }).textContent)).toEqual([
      t('journal.food.heading'),
      t('journal.workout.heading'),
      tWidgets('widgets.addFood.title'),
      tWidgets('widgets.progress.title'),
      tWidgets('widgets.note.title'),
      tWidgets('widgets.water.title'),
    ]);
    const food = sections[0] as HTMLElement;
    const workout = sections[1] as HTMLElement;
    expect(within(food).getByRole('button', { name: t('journal.addFood') })).toBeTruthy();
    expect(workout.contains(start)).toBe(true);
  });

  test('AC-F098-09 starting a workout is one tap from landing and no widget offers Remove', async () => {
    const strength = fakeStrength();
    const { user } = journal(width, strength);
    const start = await screen.findByRole('button', { name: t('journal.startWorkout') });
    expect(screen.queryByRole('button', { name: /Elimină/ })).toBeNull();
    await user.click(start);
    await waitFor(() => expect(appPath()).toBe(href('/antrenamente/activ')));
  });
});

describe('T-322 AC-F098-06 a widget that fails to render', () => {
  test('shows the error with Retry while the other widgets stay usable, and Retry renders it again', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    let fail = true;
    const layout = defaultLayout('client_home', [
      {
        type: 'one',
        surface: 'client_home',
        feature: 'F-017',
        sizes: ['M'],
        removable: true,
        singleton: true,
        inDefault: true,
      },
      {
        type: 'two',
        surface: 'client_home',
        feature: 'F-018',
        sizes: ['M'],
        removable: false,
        singleton: true,
        inDefault: true,
      },
    ]);
    function Broken(): never | string {
      if (fail) throw new Error('render fault');
      return 'restored';
    }
    render(
      <DashboardGrid
        layout={layout}
        views={{
          one: { title: () => 'Unu', render: () => <Broken /> },
          two: { title: () => 'Doi', render: () => <button type="button">Acțiune</button> },
        }}
      />,
    );
    const [first, second] = screen.getAllByRole('region') as [HTMLElement, HTMLElement];
    expect(within(first).getByRole('alert').textContent).toContain(t('error.generic'));
    expect(within(second).getByRole('button', { name: 'Acțiune' })).toBeTruthy();
    expect(within(second).queryByRole('alert')).toBeNull();
    fail = false;
    await userEvent.click(
      within(first).getByRole('button', { name: t('a11y.itemAction', { action: t('action.retry'), item: 'Unu' }) }),
    );
    expect(within(first).getByText('restored')).toBeTruthy();
    error.mockRestore();
  });
});
