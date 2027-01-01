// Task 905, web half: the entry time on SCR-045 Client food day, in the entry's own zone; none when none was entered.
import { screen } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';
import type { Instant } from '@reps/shared/time';
import { clientRoute, must, renderTrainer, resetCoaching, trainerWorld } from '../coaching/coaching-render.tsx';
import { WIDTHS } from '../setup.tsx';
import '../modules/food.ts';
import '../modules/coaching.ts';
import '../modules/client-food.ts';

afterEach(resetCoaching);

const AT = '2026-12-08T06:05:00.000Z' as Instant;

describe.each(WIDTHS)('SCR-045 entry time at %i px', (width) => {
  async function open(change: (entries: ReturnType<typeof trainerWorld>['reads']['entries']) => void) {
    const world = trainerWorld();
    change(world.reads.entries);
    renderTrainer(world, { route: `${clientRoute(world)}/mancare/2026-12-08`, width });
    await screen.findByText('Iaurt natural');
  }

  test('the time shows as the wall clock of the entry zone', async () => {
    await open(([first, second]) => {
      Object.assign(must(first), { eatenAt: AT, entryZone: 'Europe/Bucharest' });
      Object.assign(must(second), { eatenAt: AT, entryZone: 'America/New_York' });
    });
    expect(screen.getByText(/^08:05 · .*90 kcal$/)).toBeTruthy();
    expect(screen.getByText(/^01:05 · .*375 kJ$/)).toBeTruthy();
  });

  test('an entry with no entered time shows none', async () => {
    await open(([first]) => {
      Object.assign(must(first), { eatenAt: AT });
    });
    expect(screen.getByText(/375 kJ/).textContent).not.toMatch(/\d{2}:\d{2}/);
    expect(document.body.textContent?.match(/\d{2}:\d{2}/g)).toHaveLength(1);
  });
});
