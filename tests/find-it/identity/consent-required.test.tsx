// T-310 (WP-065, G-144; AC-F001-07, D-502): a journal write answered `consent_required` shows the approved message
// where it failed, not the generic error; a trainer's goal for a client without consent names the client's consent.
// 390 and 1280 px with the in-memory fakes.
import { screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { addSet, newDraft } from '@reps/domain-strength';
import { t } from '@reps/i18n';
import type { Decimal } from '@reps/shared/decimal';
import type { Uuid } from '@reps/shared/ids';
import { err } from '@reps/shared/result';
import type { IanaZone, Instant } from '@reps/shared/time';
import { clientRoute, renderTrainer, resetCoaching, trainerWorld } from '../coaching/coaching-render.tsx';
import { fakeFood } from '../fakes/food.ts';
import { fakeStrength, type FakeStrength } from '../fakes/strength.ts';
import { fakeTransfer } from '../fakes/transfer.ts';
import { CLIENT, renderApp, WIDTHS } from '../setup.tsx';
import { renderStrength, resetStrength } from '../strength/strength-render.tsx';
import { importLabel, renderTransfer, resetTransfer, toPreview } from '../transfer/transfer-render.tsx';
import '../modules/identity.ts';
import '../modules/strength.ts';
import '../modules/transfer.ts';
import '../modules/coaching.ts';
import '../modules/client-food.ts';
import '../modules/food.ts';

afterEach(async () => {
  await resetCoaching();
  await resetStrength();
  await resetTransfer();
});

/** A one-set workout draft on the device; `unconfirmed` is a finish whose answer was lost (D-426). */
function seedDraft(strength: FakeStrength, status: 'in_progress' | 'unconfirmed'): void {
  const row = strength.seedExercise('Ramat cu bara');
  const draft = addSet(
    newDraft({
      accountId: CLIENT.id,
      sessionId: 'ffffffff-0000-4000-8000-000000000001' as Uuid,
      now: '2026-12-08T08:00:00.000Z' as Instant,
      zone: 'Europe/Bucharest' as IanaZone,
    }),
    {
      id: 'ffffffff-0000-4000-8000-000000000002' as Uuid,
      exerciseId: row.id,
      exerciseName: row.name,
      loadValue: '30' as Decimal,
      loadUnit: 'kg',
      reps: 8,
      savedAt: '2026-12-08T08:05:00.000Z' as Instant,
    },
  );
  strength.draft = {
    ...draft,
    status,
    finishOperationId: status === 'unconfirmed' ? draft.sessionId : null,
  } as typeof draft;
}

const consentAlert = () =>
  waitFor(() => expect(screen.getAllByRole('alert').some((a) => a.textContent === t('consent.required'))).toBe(true));

describe.each(WIDTHS)('consent_required messages at %i px', (width) => {
  test('T-310 a water save refused for consent shows the consent message, not the generic error', async () => {
    const food = fakeFood();
    food.saveWaterEntry = vi.fn().mockResolvedValue(err({ kind: 'consent_required' }));
    // The client still holds a consent (withdrawn elsewhere after the last read); the server refuses the write.
    const { user } = renderApp({ route: '/mancare/2026-12-08', width, account: CLIENT, data: { food } });
    expect(await screen.findByText(t('food.water.empty'))).toBeTruthy();
    await user.click(screen.getByRole('button', { name: t('food.water.quick', { ml: '250' }) }));
    await waitFor(() =>
      expect(screen.getAllByRole('alert').some((a) => a.textContent === t('consent.required'))).toBe(true),
    );
    expect(screen.queryByText(t('error.generic'))).toBeNull();
  });

  test("T-310 a trainer goal refused for the client's consent names the client's consent", async () => {
    const world = trainerWorld();
    world.reads.food.saveTrainerGoal = vi.fn().mockResolvedValue(err({ kind: 'consent_required' }));
    const { user } = renderTrainer(world, { route: `${clientRoute(world)}/mancare/2026-12-08`, width });
    await screen.findByText('Iaurt natural');
    await user.type(await screen.findByRole('textbox', { name: t('food.goals.energy') }), '2200');
    await user.click(screen.getByRole('radio', { name: t('food.unit.kcal') }));
    await user.click(screen.getByRole('button', { name: t('tfood.goal.save') }));
    expect(await screen.findByText(t('tfood.goal.clientConsent'))).toBeTruthy();
  });

  test('T-310 a workout finish refused for consent shows the consent message and keeps the draft editable', async () => {
    const strength = fakeStrength();
    seedDraft(strength, 'in_progress');
    strength.finishFault = 'consent_required';
    const { user } = renderStrength({ route: '/antrenamente/activ', width, strength });
    await user.click(await screen.findByRole('button', { name: t('active.finish') }));
    await consentAlert();
    expect(screen.queryByText(t('active.rejected'))).toBeNull();
    expect([strength.draft?.status, strength.sessions.size]).toEqual(['in_progress', 0]);
  });

  test('T-310 the launch retry of an unconfirmed finish refused for consent shows the message, not the frozen card', async () => {
    const strength = fakeStrength();
    seedDraft(strength, 'unconfirmed');
    strength.finishFault = 'consent_required';
    renderStrength({ route: '/antrenamente', width, strength });
    await consentAlert();
    expect(await screen.findByRole('link', { name: t('journal.resumeWorkout') })).toBeTruthy();
    expect(screen.queryByText(t('workouts.unconfirmedCard'))).toBeNull();
    expect(strength.draft?.status).toBe('in_progress');
  });

  test('T-310 an import refused for consent shows the consent message, not the import error', async () => {
    const transfer = fakeTransfer();
    transfer.seedExercise('Genuflexiuni');
    const { user } = renderTransfer({ width, transfer });
    await toPreview(user, '03/04/2026;Genuflexiuni;60;kg;5\n', {
      Genuflexiuni: t('import.exSuggested', { name: 'Genuflexiuni' }),
    });
    transfer.importFault = 'consent_required';
    await user.click(await screen.findByRole('button', { name: importLabel(1) }));
    await consentAlert();
    expect(screen.queryByText(t('import.rejected'))).toBeNull();
    expect(transfer.storedSets).toBe(0);
  });
});
