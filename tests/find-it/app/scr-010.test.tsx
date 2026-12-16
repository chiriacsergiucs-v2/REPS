// SCR-010 Journal today (screens.md; ui-tests.md §3; WP-045) at 390 and 1280 px with the in-memory food and strength
// fakes: UIAC-SCR010-01 (new account: the two first actions, no "0 kcal"), UIAC-SCR010-02 (a draft: continue, no
// start), UIAC-SCR010-04 (an unconfirmed finish: "Antrenament neconfirmat" and Retry with the same operation id, neither
// start nor continue, RV3-003), and the composed states: today's totals, the last session line, the food section
// failing alone, and start opening SCR-021. UIAC-SCR010-03: the slot holds consent's connection banner (CMP-169,
// WP-058; G-019), whose own states are in `tests/ui/consent-banner.test.tsx`.
import { screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';
import { href } from '../../../apps/web/src/app/router.tsx';
import { addSet, newDraft, type WorkoutDraft } from '../../../apps/web/src/domains/strength/index.ts';
import { t } from '../../../apps/web/src/platform/i18n/index.ts';
import type { Decimal } from '../../../apps/web/src/shared/decimal.ts';
import type { OperationId, Uuid } from '../../../apps/web/src/shared/ids.ts';
import { err } from '../../../apps/web/src/shared/result.ts';
import type { IanaZone, Instant } from '../../../apps/web/src/shared/time.ts';
import { fakeFood } from '../fakes/food.ts';
import { fakeStrength, type FakeStrength } from '../fakes/strength.ts';
import { CLIENT, expectHeadingOutline, WIDTHS } from '../setup.tsx';
import { appPath, renderStrength, resetStrength, setOnline } from '../strength/strength-render.tsx';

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
      'ritm.invitation.accepted',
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
    await user.click(screen.getByRole('button', { name: t('action.retry') }));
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
    await user.click(await screen.findByRole('button', { name: t('action.retry') }));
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
    expect(screen.getByRole('button', { name: t('action.retry') })).toBeTruthy();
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
