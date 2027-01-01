// Audit batch B010 on the fasting section (SCR-011): a start or end whose answer was lost is sent again with the same
// operation id and the clock reading of the first press (P1-12), and start and end never leave focus on the page (P5-25).
import { screen, waitFor } from '@testing-library/react';
import { describe, expect, test } from 'vitest';
import { t } from '@reps/i18n';
import type { OperationId } from '@reps/shared/ids';
import { err } from '@reps/shared/result';
import { fakeFood } from '../fakes/food.ts';
import { CLIENT, renderApp } from '../setup.tsx';
import '../modules/food.ts';

const ROUTE = '/mancare/2026-12-08';
const start = () => screen.findByRole('button', { name: t('food.fasting.start') });
const end = () => screen.findByRole('button', { name: t('food.fasting.end') });
const heading = () => screen.getByRole('heading', { name: t('food.fasting.title') });

function open() {
  const food = fakeFood();
  let now = '2026-12-08T10:00:00.000Z';
  const view = renderApp({ route: ROUTE, account: CLIENT, data: { food }, clock: () => now });
  return { food, later: (next: string) => void (now = next), ...view };
}

describe('a lost fasting answer', () => {
  test('the start and then the end are retried with their held id and time', async () => {
    const { food, later, user } = open();
    const sent: { id: OperationId; input: unknown }[] = [];
    const startFast = food.startFast.bind(food);
    food.startFast = async (input, opts) => {
      sent.push({ id: opts.operationId, input });
      return sent.length === 1 ? err({ kind: 'unconfirmed' }) : startFast(input, opts);
    };
    await user.click(await start());
    await screen.findByRole('alert');
    later('2026-12-08T11:00:00.000Z');
    await user.click(await start());
    await end();
    expect(sent).toHaveLength(2);
    expect(sent[1]).toEqual(sent[0]);

    const ends: { id: OperationId; input: unknown }[] = [];
    const endFast = food.endFast.bind(food);
    food.endFast = async (input, opts) => {
      ends.push({ id: opts.operationId, input });
      return ends.length === 1 ? err({ kind: 'unconfirmed' }) : endFast(input, opts);
    };
    await user.click(await end());
    await screen.findByRole('alert');
    later('2026-12-08T12:00:00.000Z');
    await user.click(await end());
    await start();
    expect(ends).toHaveLength(2);
    expect(ends[1]).toEqual(ends[0]);
  });
});

describe('fasting focus', () => {
  test('start and end move focus to the section heading', async () => {
    const { user } = open();
    await user.click(await start());
    await end();
    await waitFor(() => expect(document.activeElement).toBe(heading()));
    await user.click(await end());
    await start();
    await waitFor(() => expect(document.activeElement).toBe(heading()));
  });
});
