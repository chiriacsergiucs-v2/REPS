// Task 121 (PF-103, Question 97): the in-app signal at the end of a rest on SCR-021. The phone vibrates and a tone plays
// once, only while the app is open; no rest, a stopped rest, a hidden page and a late return give none.
import { act, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { t } from '@reps/i18n';
import type { Decimal } from '@reps/shared/decimal';
import type { Uuid } from '@reps/shared/ids';
import type { IanaZone, Instant } from '@reps/shared/time';
import { addSet, newDraft } from '@reps/domain-strength/model';
import { CLIENT, WIDTHS } from '../setup.tsx';
import { fakeStrength } from '../fakes/strength.ts';
import { renderStrength, resetStrength } from './strength-render.tsx';
import '../modules/strength.ts';

const START = Date.parse('2026-12-08T10:00:00.000Z');
const vibrate = vi.fn(() => true);
const tones = vi.fn();

class FakeAudio {
  state = 'suspended';
  currentTime = 0;
  destination = {};
  resume = async () => void (this.state = 'running');
  createGain = () => ({ gain: { setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn() }, connect: vi.fn() });
  createOscillator = () => ({ frequency: { value: 0 }, connect: vi.fn(), start: tones, stop: vi.fn() });
}

const setVisibility = (state: 'hidden' | 'visible') =>
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state });

let now = START;
beforeEach(() => {
  now = START;
  vibrate.mockClear();
  tones.mockClear();
  Object.defineProperty(navigator, 'vibrate', { configurable: true, value: vibrate });
  vi.stubGlobal('AudioContext', FakeAudio);
});
afterEach(async () => {
  setVisibility('visible');
  await resetStrength();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(navigator, 'vibrate');
});

/** A workout with one saved set and a 90 s rest that started 60 s ago. */
function resting() {
  const strength = fakeStrength();
  const row = strength.seedExercise('Ramat cu bara');
  strength.draft = {
    ...addSet(
      newDraft({
        accountId: CLIENT.id,
        sessionId: 'eeeeeeee-0000-4000-8000-000000000001' as Uuid,
        now: '2026-12-08T08:00:00.000Z' as Instant,
        zone: 'Europe/Bucharest' as IanaZone,
      }),
      {
        id: 'eeeeeeee-0000-4000-8000-000000000100' as Uuid,
        exerciseId: row.id,
        exerciseName: row.name,
        loadValue: '30' as Decimal,
        loadUnit: 'kg',
        reps: 8,
        savedAt: '2026-12-08T09:59:00.000Z' as Instant,
      },
    ),
    restTimerRun: { exerciseId: row.id, startedAt: '2026-12-08T09:59:00.000Z' as Instant, durationSeconds: 90 },
  };
  strength.timerList = [{ exerciseId: row.id, enabled: true, durationSeconds: 90, revision: 1 }];
  return strength;
}
const open = (width: 390 | 1280, strength = resting()) =>
  renderStrength({ route: '/antrenamente/activ', width, strength, clock: () => new Date(now).toISOString() });
/** Moves the clock and waits for the screen's next one-second tick to have read it. */
const passTo = async (seconds: number) => {
  now = START + seconds * 1000;
  await act(async () => void (await new Promise((resolve) => setTimeout(resolve, 1100))));
};

describe.each(WIDTHS)('Task 121 rest end signal at %i px', (width) => {
  test('nothing while the rest runs, one vibration at its end, and the text still says it', async () => {
    open(width);
    await screen.findByRole('timer');
    await passTo(10);
    expect(vibrate).not.toHaveBeenCalled();
    await passTo(30);
    await waitFor(() => expect(screen.getByRole('timer').textContent).toContain(t('timer.done')));
    expect(vibrate).toHaveBeenCalledTimes(1);
    await passTo(32);
    expect(vibrate).toHaveBeenCalledTimes(1);
  });

  test('a stopped rest gives no signal', async () => {
    const { user } = open(width);
    await screen.findByRole('timer');
    await user.click(screen.getByRole('button', { name: t('timer.stop') }));
    await waitFor(() => expect(screen.queryByRole('timer')).toBeNull());
    await passTo(30);
    expect(vibrate).not.toHaveBeenCalled();
  });

  test('an end that passed while the page was hidden gives none, also after the return', async () => {
    open(width);
    await screen.findByRole('timer');
    setVisibility('hidden');
    await passTo(30);
    setVisibility('visible');
    await passTo(31);
    expect(vibrate).not.toHaveBeenCalled();
  });

  test('a workout reopened long after the end gives none', async () => {
    now = START + 200_000;
    open(width);
    expect((await screen.findByRole('timer')).textContent).toContain(t('timer.done'));
    expect(vibrate).not.toHaveBeenCalled();
  });

  test('without vibration (iPhone) the rest started by a saved set ends with one tone', async () => {
    Reflect.deleteProperty(navigator, 'vibrate');
    const { user } = open(width);
    await screen.findByRole('timer');
    await user.click(screen.getByRole('button', { name: new RegExp(`^${t('active.addSet')}`) }));
    await screen.findByRole('textbox', { name: t('set.reps') });
    await user.click(screen.getByRole('button', { name: t('active.saveSet') }));
    await waitFor(() => expect(screen.getByRole('timer').textContent).toContain(t('timer.running', { time: '01:30' })));
    await passTo(90);
    expect(tones).toHaveBeenCalledTimes(1);
  });
});
