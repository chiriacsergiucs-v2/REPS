// SCR-042 "load more" (audit batch B036: P1-54 and P5-73, ClientPage half): a second press while the next page is read
// reads no further page, and when the last page removes the button the first added row takes focus.
import { screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';
import { t } from '@reps/i18n';
import { err } from '@reps/shared/result';
import type { CivilDate } from '@reps/shared/time';
import { clientRoute, renderTrainer, resetCoaching, trainerWorld } from '../coaching/coaching-render.tsx';
import { session } from '../fakes/coaching.ts';
import { WIDTHS } from '../setup.tsx';
import '../modules/coaching.ts';
import '../modules/coaching.ts';

afterEach(resetCoaching);

const workouts = () =>
  within(screen.getByRole('heading', { level: 2, name: t('client.workouts') }).closest('section') as HTMLElement);

/** 25 sessions; the read of the second page waits until `release` is called. */
function heldWorld() {
  const world = trainerWorld();
  for (let i = 1; i <= 23; i += 1) {
    world.reads.sessions.push(
      session(world.pair.clientId, { sessionDate: `2026-11-${String(i).padStart(2, '0')}` as CivilDate }),
    );
  }
  let release!: () => void;
  const held = new Promise<void>((resolve) => (release = resolve));
  const limits: (number | undefined)[] = [];
  const list = world.reads.strength.listClientSessions.bind(world.reads.strength);
  world.reads.strength.listClientSessions = async (clientId, options) => {
    limits.push(options?.limit);
    if (options?.limit === 41) await held;
    return list(clientId, options);
  };
  return { world, limits, release };
}

describe.each(WIDTHS)('SCR-042 load more at %i px', (width) => {
  test('a second press reads no extra page, and focus goes to the first added row', async () => {
    const { world, limits, release } = heldWorld();
    const { user } = renderTrainer(world, { route: clientRoute(world), width });
    await waitFor(() => expect(workouts().getAllByRole('link')).toHaveLength(20));
    const more = workouts().getByRole('button', { name: t('workouts.loadMore') });
    await user.click(more);
    await user.click(more);
    expect(limits.filter((limit) => limit === 41)).toHaveLength(1);

    release();
    await waitFor(() => expect(workouts().getAllByRole('link')).toHaveLength(25));
    expect(limits.filter((limit) => limit !== 21)).toEqual([41]);
    expect(workouts().queryByRole('button', { name: t('workouts.loadMore') })).toBeNull();
    await waitFor(() => expect(document.activeElement).toBe(workouts().getAllByRole('link')[20]));
  });
});

describe('SCR-042 load more that fails', () => {
  test('keeps the rows already read and shows the error beside the button', async () => {
    const { world } = heldWorld();
    const list = world.reads.strength.listClientSessions.bind(world.reads.strength);
    world.reads.strength.listClientSessions = async (clientId, options) =>
      options?.limit === 41 ? err({ kind: 'offline' as const }) : list(clientId, options);
    const { user } = renderTrainer(world, { route: clientRoute(world), width: 390 });
    await waitFor(() => expect(workouts().getAllByRole('link')).toHaveLength(20));
    await user.click(workouts().getByRole('button', { name: t('workouts.loadMore') }));
    expect(await workouts().findByRole('alert')).toBeTruthy();
    expect(workouts().getAllByRole('link')).toHaveLength(20);
    expect(workouts().getByRole('button', { name: t('workouts.loadMore') })).toBeTruthy();
  });
});
