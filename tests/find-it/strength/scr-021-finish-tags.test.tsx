// SCR-021 Active workout, the finish tags of Task 246 (screens.md SCR-021 States; ui-tests.md §3) at 390 and 1280 px with
// the in-memory strength fake: a finish with no connection shows the "Fără conexiune" tag and sends nothing; a finish the
// server refuses shows the "Antrenament păstrat pe dispozitiv" tag and leaves the draft editable; an unconfirmed finish
// keeps its own tag and Retry; the tag clears on the next attempt. The draft record is the one T-080 restores, unchanged.
import { act, screen } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';
import { addSet, newDraft, type Exercise } from '../../../apps/web/src/domains/strength/index.ts';
import { t } from '@reps/i18n';
import type { Decimal } from '@reps/shared/decimal';
import type { Uuid } from '@reps/shared/ids';
import type { IanaZone, Instant } from '@reps/shared/time';
import { fakeStrength, type FakeStrength } from '../fakes/strength.ts';
import { CLIENT, WIDTHS } from '../setup.tsx';
import { renderStrength, resetStrength, setOnline } from './strength-render.tsx';
import { rowName } from '../../row-name.ts';
import '../modules/strength.ts';

afterEach(async () => {
  setOnline(true);
  await resetStrength();
});

function startDraft(strength: FakeStrength, exercise: Exercise) {
  const draft = newDraft({
    accountId: CLIENT.id,
    sessionId: 'eeeeeeee-0000-4000-8000-000000000001' as Uuid,
    now: '2026-12-08T08:00:00.000Z' as Instant,
    zone: 'Europe/Bucharest' as IanaZone,
  });
  strength.draft = addSet(draft, {
    id: 'eeeeeeee-0000-4000-8000-000000000100' as Uuid,
    exerciseId: exercise.id,
    exerciseName: exercise.name,
    loadValue: '30' as Decimal,
    loadUnit: 'kg',
    reps: 8,
    savedAt: '2026-12-08T08:05:00.000Z' as Instant,
  });
}

const OFFLINE_TAG = () => screen.queryByText(t('active.stateOffline'));
const KEPT_TAG = () => screen.queryByText(t('active.stateDraftKept'));
const UNCONFIRMED_TAG = () => screen.queryByText(t('workouts.unconfirmedCard'));

describe.each(WIDTHS)('SCR-021 finish tags at %i px', (width) => {
  function setup() {
    const strength = fakeStrength();
    startDraft(strength, strength.seedExercise('Ramat cu bara'));
    return strength;
  }

  test('Task 246 T-080 a finish with no connection shows the Offline tag and the offline text, sends nothing, leaves the draft as it was', async () => {
    const strength = setup();
    const stored = structuredClone(strength.draft);
    setOnline(false);
    const { user } = renderStrength({ route: '/antrenamente/activ', width, strength });
    expect(await screen.findByRole('button', { name: t('active.finish') })).toBeTruthy();
    expect(OFFLINE_TAG()).toBeNull();
    await user.click(screen.getByRole('button', { name: t('active.finish') }));
    expect(await screen.findByText(t('active.stateOffline'))).toBeTruthy();
    expect(screen.getByText(t('active.offlineFinish'))).toBeTruthy();
    expect(KEPT_TAG()).toBeNull();
    expect(strength.finishCalls).toHaveLength(0);
    expect(strength.draft).toEqual(stored);
    // The draft stays editable: the controls are still there.
    expect(screen.getByRole('button', { name: t('active.addExercise') })).toBeTruthy();
    expect(screen.getByRole('button', { name: t('active.discard') })).toBeTruthy();
  });

  test('Task 246 a finish the server refuses shows the Draft-kept tag, says why, and leaves the draft editable', async () => {
    const strength = setup();
    strength.finishFault = 'consent_required';
    const { user } = renderStrength({ route: '/antrenamente/activ', width, strength });
    await user.click(await screen.findByRole('button', { name: t('active.finish') }));
    expect(await screen.findByText(t('active.stateDraftKept'))).toBeTruthy();
    expect(screen.getByText(t('consent.required'))).toBeTruthy();
    expect(OFFLINE_TAG()).toBeNull();
    expect(strength.finishCalls).toHaveLength(1);
    expect(strength.draft?.status).toBe('in_progress');
    expect(strength.draft?.sets).toHaveLength(1);
    for (const control of ['active.addExercise', 'active.editSet', 'active.deleteSet', 'active.discard'] as const) {
      expect(screen.getByRole('button', { name: rowName(control) })).toBeTruthy();
    }
    expect(screen.queryByText(t('active.unconfirmedReadOnly'))).toBeNull();
  });

  test('Task 246 an unconfirmed finish keeps the unconfirmed tag and Retry, with neither the Offline nor the Draft-kept tag', async () => {
    const strength = setup();
    strength.finishFault = 'unconfirmed';
    const { user } = renderStrength({ route: '/antrenamente/activ', width, strength });
    await user.click(await screen.findByRole('button', { name: t('active.finish') }));
    expect(await screen.findByText(t('active.unconfirmedReadOnly'))).toBeTruthy();
    expect(UNCONFIRMED_TAG()).toBeTruthy();
    expect(screen.getByRole('button', { name: t('action.retry') })).toBeTruthy();
    expect(OFFLINE_TAG()).toBeNull();
    expect(KEPT_TAG()).toBeNull();
    expect(strength.draft?.status).toBe('unconfirmed');
    // Retry that is again unconfirmed keeps the tag and Retry.
    strength.finishFault = 'unconfirmed';
    await user.click(screen.getByRole('button', { name: t('action.retry') }));
    expect(strength.finishCalls).toHaveLength(2);
    expect(UNCONFIRMED_TAG()).toBeTruthy();
    expect(screen.getByRole('button', { name: t('action.retry') })).toBeTruthy();
    expect(strength.finishCalls[1]?.operationId).toBe(strength.finishCalls[0]?.operationId);
  });

  test('Task 246 the Offline tag clears on the next attempt: online again, a refused finish shows only the Draft-kept tag', async () => {
    const strength = setup();
    setOnline(false);
    const { user } = renderStrength({ route: '/antrenamente/activ', width, strength });
    await user.click(await screen.findByRole('button', { name: t('active.finish') }));
    expect(await screen.findByText(t('active.stateOffline'))).toBeTruthy();
    setOnline(true);
    act(() => {
      window.dispatchEvent(new Event('online'));
    });
    strength.finishFault = 'consent_required';
    await user.click(screen.getByRole('button', { name: t('active.finish') }));
    expect(await screen.findByText(t('active.stateDraftKept'))).toBeTruthy();
    expect(OFFLINE_TAG()).toBeNull();
    expect(screen.queryByText(t('active.offlineFinish'))).toBeNull();
  });

  test('Task 246 the Draft-kept tag clears on the next attempt: a finish that goes through leaves the screen with no tag', async () => {
    const strength = setup();
    strength.finishFault = 'consent_required';
    const { user } = renderStrength({ route: '/antrenamente/activ', width, strength });
    await user.click(await screen.findByRole('button', { name: t('active.finish') }));
    expect(await screen.findByText(t('active.stateDraftKept'))).toBeTruthy();
    await user.click(screen.getByRole('button', { name: t('active.finish') }));
    expect(
      await screen.findByRole('heading', { level: 1, name: t('session.title', { date: '8 dec. 2026' }) }),
    ).toBeTruthy();
    expect(KEPT_TAG()).toBeNull();
    expect(strength.sessions.size).toBe(1);
    expect(strength.draft).toBeNull();
  });
});
