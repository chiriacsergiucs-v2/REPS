// T-310 (WP-065, G-144; AC-F001-07, D-502): a journal write answered `consent_required` shows the approved message
// where it failed, not the generic error; a trainer's goal for a client without consent names the client's consent.
// 390 and 1280 px with the in-memory fakes.
import { screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { t } from '../../../src/platform/i18n/index.ts';
import { err } from '../../../src/shared/result.ts';
import { clientRoute, renderTrainer, resetCoaching, trainerWorld } from '../coaching/coaching-render.tsx';
import { fakeFood } from '../fakes/food.ts';
import { fakeIdentity } from '../fakes/identity.ts';
import { CLIENT, renderApp, WIDTHS } from '../setup.tsx';

afterEach(resetCoaching);

describe.each(WIDTHS)('consent_required messages at %i px', (width) => {
  test('T-310 a water save refused for consent shows the consent message, not the generic error', async () => {
    const food = fakeFood();
    food.saveWaterEntry = vi.fn().mockResolvedValue(err({ kind: 'consent_required' }));
    const { user } = renderApp({
      route: '/mancare/2026-12-08',
      width,
      account: CLIENT,
      data: { food, identity: fakeIdentity({ consent: 'withdrawn' }) },
    });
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
});
