// T-193 (QG-16, A-09; WP-072): status changes are announced to assistive technology at 390 and 1280 px. Each status
// text is found by its visible Romanian text and must sit in a live region: a polite `status` (or `aria-live="polite"`)
// for progress and state, an `alert` for errors and denials. "Change requested" (AC-F021-02), "Not yet confirmed"
// (AC-F004-01 and the food save), "Rest over" (AC-F048-02) and the errors of AC-F014-02. A countdown that is still
// running is never announced (it would speak every second).
import { screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { addSet, newDraft, type Exercise } from '@reps/domain-strength';
import { t } from '@reps/i18n';
import type { Decimal } from '@reps/shared/decimal';
import type { Uuid } from '@reps/shared/ids';
import type { IanaZone, Instant } from '@reps/shared/time';
import { ALEX, connection, fakeConsent } from '../fakes/consent.ts';
import { fakeFood } from '../fakes/food.ts';
import { fakeStrength, type FakeStrength } from '../fakes/strength.ts';
import { CLIENT, renderApp, WIDTHS } from '../setup.tsx';
import { renderStrength, resetStrength } from '../strength/strength-render.tsx';
import '../modules/all.ts';
import '../modules/strength.ts';

afterEach(async () => {
  vi.restoreAllMocks();
  await resetStrength();
});

const LIVE = '[role="status"], [role="alert"], [role="alertdialog"], [aria-live="polite"], [aria-live="assertive"]';

/** The live region that holds an element, or null; `aria-live="off"` on the way up silences it. */
function liveRegionOf(el: Element): Element | null {
  for (let node: Element | null = el; node; node = node.parentElement) {
    if (node.getAttribute('aria-live') === 'off') return null;
    if (node.matches(LIVE)) return node;
  }
  return null;
}

/** Some element showing exactly `text` is inside a live region of the expected politeness. */
async function expectAnnounced(text: string, politeness: 'polite' | 'assertive'): Promise<void> {
  await waitFor(() => {
    const regions = screen
      .getAllByText(text)
      .map(liveRegionOf)
      .filter((r): r is Element => r !== null)
      .map((r) => {
        const role = r.getAttribute('role');
        const live = r.getAttribute('aria-live');
        return live === 'assertive' || role === 'alert' || role === 'alertdialog' ? 'assertive' : 'polite';
      });
    expect(regions).toContain(politeness);
  });
}

function draftWithSet(
  strength: FakeStrength,
  exercise: Exercise,
  restTimerRun?: { startedAt: string; seconds: number },
) {
  let draft = newDraft({
    accountId: CLIENT.id,
    sessionId: 'eeeeeeee-0000-4000-8000-0000000001a1' as Uuid,
    now: '2026-12-08T08:00:00.000Z' as Instant,
    zone: 'Europe/Bucharest' as IanaZone,
  });
  draft = addSet(draft, {
    id: 'eeeeeeee-0000-4000-8000-0000000001b1' as Uuid,
    exerciseId: exercise.id,
    exerciseName: exercise.name,
    loadValue: '30' as Decimal,
    loadUnit: 'kg',
    reps: 8,
    savedAt: '2026-12-08T08:05:00.000Z' as Instant,
  });
  strength.draft = restTimerRun
    ? {
        ...draft,
        restTimerRun: {
          exerciseId: exercise.id,
          startedAt: restTimerRun.startedAt as Instant,
          durationSeconds: restTimerRun.seconds,
        },
      }
    : draft;
}

describe.each(WIDTHS)('T-193 at %i px', (width) => {
  test('T-193 AC-F021-02 "Modificare cerută" is announced politely while the server has not answered', async () => {
    const consent = fakeConsent({ me: CLIENT.id });
    const pair = connection(CLIENT.id);
    consent.connections.push(pair);
    let release: () => void = () => undefined;
    consent.gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const { user } = renderApp({
      route: `/conexiuni/antrenor/${pair.relationshipId}`,
      width,
      account: CLIENT,
      data: { consent },
    });
    await screen.findByRole('heading', { level: 1, name: t('sharing.title', { trainer: ALEX.name }) });
    const row = screen.getByRole('group', { name: t('sharing.workouts') });
    await user.click(within(row).getByRole('button', { name: t('sharing.revoke') }));
    await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: t('sharing.revoke') }));
    await expectAnnounced(t('sharing.requested'), 'polite');
    release();
    await within(row).findByText(t('sharing.notShared'));
  });

  test('T-193 AC-F004-01 a finish with no answer announces "not confirmed yet" politely', async () => {
    const strength = fakeStrength();
    draftWithSet(strength, strength.seedExercise('Ramat cu bara'));
    strength.finishFault = 'lose_answer';
    const { user } = renderStrength({ route: '/antrenamente/activ', width, strength });
    await user.click(await screen.findByRole('button', { name: t('active.finish') }));
    await expectAnnounced(t('active.unconfirmedReadOnly'), 'polite');
  });

  test('T-193 a food save with no answer announces "Neconfirmat încă" politely', async () => {
    const food = fakeFood();
    food.dropAcks = 1;
    const { user } = renderApp({
      route: '/mancare/adauga?data=2026-12-08&fila=manual',
      width,
      account: CLIENT,
      data: { food },
    });
    await user.type(await screen.findByRole('textbox', { name: t('food.form.value') }), '60');
    await user.click(screen.getByRole('radio', { name: t('food.unit.kcal') }));
    await user.click(screen.getByRole('radio', { name: t('food.basis.per100g') }));
    await user.type(screen.getByRole('textbox', { name: t('food.form.portion') }), '150');
    await user.click(screen.getByRole('button', { name: t('food.form.save') }));
    await expectAnnounced(t('state.unconfirmed'), 'polite');
  });

  test('T-193 AC-F048-02 "Pauza s-a încheiat" is announced politely; a running countdown is not', async () => {
    const strength = fakeStrength();
    const row = strength.seedExercise('Ramat cu bara');
    // The services clock is 2026-12-08T10:00:00Z: started 30 s ago, 90 s long, the countdown is running.
    draftWithSet(strength, row, { startedAt: '2026-12-08T09:59:30.000Z', seconds: 90 });
    renderStrength({ route: '/antrenamente/activ', width, strength });
    const timer = await screen.findByRole('timer');
    const running = within(timer).getByText(t('timer.running', { time: '01:00' }));
    expect(liveRegionOf(running)).toBeNull();
    expect(screen.queryByText(t('timer.done'))).toBeNull();
    await resetStrength();

    // Started 2 min ago, 90 s long: the rest is over.
    draftWithSet(strength, row, { startedAt: '2026-12-08T09:58:00.000Z', seconds: 90 });
    renderStrength({ route: '/antrenamente/activ', width, strength });
    await expectAnnounced(t('timer.done'), 'polite');
  });

  test('T-193 AC-F014-02 the blocked Save names the missing basis in an alert', async () => {
    const { user } = renderApp({
      route: '/mancare/adauga?fila=manual',
      width,
      account: CLIENT,
      data: { food: fakeFood() },
    });
    await user.type(await screen.findByRole('textbox', { name: t('food.form.value') }), '60');
    await user.click(screen.getByRole('button', { name: t('food.form.save') }));
    await expectAnnounced(t('food.form.basisRequired'), 'assertive');
  });

  test('T-193 an offline save says so in an alert (D-345)', async () => {
    const food = fakeFood();
    const { user } = renderApp({
      route: '/mancare/adauga?data=2026-12-08&fila=manual',
      width,
      account: CLIENT,
      data: { food },
    });
    await user.type(await screen.findByRole('textbox', { name: t('food.form.value') }), '60');
    await user.click(screen.getByRole('radio', { name: t('food.unit.kcal') }));
    await user.click(screen.getByRole('radio', { name: t('food.basis.per100g') }));
    await user.type(screen.getByRole('textbox', { name: t('food.form.portion') }), '150');
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    food.offline = true;
    window.dispatchEvent(new Event('offline'));
    await expectAnnounced(t('banner.offline'), 'polite');
    await user.click(screen.getByRole('button', { name: t('food.form.save') }));
    await expectAnnounced(t('error.offlineWrite'), 'assertive');
  });
});
