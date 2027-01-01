// Two taps send once (audit batch B038, P5-88, and P5-83): the second press lands while the first is in flight. The
// command is held open, so a missing guard would show as a second call.
import { screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { t } from '@reps/i18n';
import type { Instant } from '@reps/shared/time';
import type { Uuid } from '@reps/shared/ids';
import { fakeFood, OWNER } from '../fakes/food.ts';
import { fakeStrength } from '../fakes/strength.ts';
import { CLIENT, renderApp, WIDTHS } from '../setup.tsx';
import { renderStrength, resetStrength } from '../strength/strength-render.tsx';
import '../modules/food.ts';
import '../modules/strength.ts';
import '../modules/home.ts';

afterEach(async () => {
  vi.restoreAllMocks();
  await resetStrength();
});

const ROUTE = '/mancare/2026-12-08';

/** Holds a command open until released; `calls` counts how often it was sent. */
function held() {
  let release = (): void => undefined;
  const gate = new Promise<void>((resolve) => (release = resolve));
  return { gate, release: () => release() };
}

describe.each(WIDTHS)('two taps at %i px', (width) => {
  test('a quick water amount is sent once and the button says it is busy', async () => {
    const food = fakeFood();
    const { gate, release } = held();
    const save = food.saveWaterEntry.bind(food);
    const spy = vi.spyOn(food, 'saveWaterEntry').mockImplementation(async (input, options) => {
      await gate;
      return save(input, options);
    });
    const { user } = renderApp({ route: ROUTE, width, account: CLIENT, data: { food } });
    const quick = await screen.findByRole('button', { name: t('food.water.quick', { ml: '250' }) });
    await user.dblClick(quick);
    expect(quick.getAttribute('aria-busy')).toBe('true');
    release();
    await waitFor(() => expect(quick.getAttribute('aria-busy')).toBeNull());
    expect(spy).toHaveBeenCalledTimes(1);
  });

  test('a fast start is sent once', async () => {
    const food = fakeFood();
    const { gate, release } = held();
    const start = food.startFast.bind(food);
    const spy = vi.spyOn(food, 'startFast').mockImplementation(async (input, options) => {
      await gate;
      return start(input, options);
    });
    const { user } = renderApp({ route: ROUTE, width, account: CLIENT, data: { food } });
    await user.dblClick(await screen.findByRole('button', { name: t('food.fasting.start') }));
    release();
    await screen.findByRole('button', { name: t('food.fasting.end') });
    expect(spy).toHaveBeenCalledTimes(1);
  });

  test('a fast end is sent once', async () => {
    const food = fakeFood();
    food.fasts.set('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', {
      id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' as Uuid,
      clientId: OWNER,
      startedAt: '2026-12-08T02:00:00.000Z' as Instant,
      endedAt: null,
      revision: 1,
    });
    const { gate, release } = held();
    const end = food.endFast.bind(food);
    const spy = vi.spyOn(food, 'endFast').mockImplementation(async (input, options) => {
      await gate;
      return end(input, options);
    });
    const { user } = renderApp({ route: ROUTE, width, account: CLIENT, data: { food } });
    await user.dblClick(await screen.findByRole('button', { name: t('food.fasting.end') }));
    release();
    await screen.findByRole('button', { name: t('food.fasting.start') });
    expect(spy).toHaveBeenCalledTimes(1);
  });

  test('the Undo of a deleted entry is sent once', async () => {
    const food = fakeFood();
    const entry = food.seed({ journalDate: '2026-12-07', energyValue: '90' });
    const stored = food.entries.get(entry.id);
    if (stored) food.entries.set(entry.id, { ...stored, deletedAt: '2026-12-08T09:00:00.000Z' as Instant });
    const { gate, release } = held();
    const undo = food.undoDeleteFoodEntry.bind(food);
    const spy = vi.spyOn(food, 'undoDeleteFoodEntry').mockImplementation(async (input, options) => {
      await gate;
      return undo(input, options);
    });
    const { user } = renderApp({ route: `/mancare/intrare/${entry.id}`, width, account: CLIENT, data: { food } });
    await user.dblClick(await screen.findByRole('button', { name: t('action.undoDelete') }));
    release();
    await screen.findByRole('button', { name: t('action.delete') });
    expect(spy).toHaveBeenCalledTimes(1);
  });

  test('the journal widget starts a workout once', async () => {
    const strength = fakeStrength();
    const { gate, release } = held();
    const start = strength.startDraft.bind(strength);
    const spy = vi.spyOn(strength, 'startDraft').mockImplementation(async (input) => {
      await gate;
      return start(input);
    });
    const { user } = renderStrength({ route: '/jurnal', width, strength });
    await user.dblClick(await screen.findByRole('button', { name: t('journal.startWorkout') }));
    release();
    await waitFor(() => expect(window.location.pathname).toBe('/antrenamente/activ'));
    expect(spy).toHaveBeenCalledTimes(1);
  });
});
