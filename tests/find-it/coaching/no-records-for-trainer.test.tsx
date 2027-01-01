// T-306 and T-309 (WP-100 and WP-101; F-096, F-097, BR-025, D-500): records, the progress graph, estimates and the new-record mark are owner-only. A trainer with a workout
// grant sees raw sets on the client's session (SCR-044), and the exercise history (SCR-060) is built only from the
// signed-in account's own sessions, so a trainer who opens the client's exercise id finds nothing of the client.
import { screen } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';
import { t } from '@reps/i18n';
import { fakeStrength } from '../fakes/strength.ts';
import { WIDTHS } from '../setup.tsx';
import { ZONE } from '../strength/strength-render.tsx';
import { clientRoute, renderTrainer, resetCoaching, sessionOn, trainerWorld } from './coaching-render.tsx';
import '../modules/coaching.ts';
import '../modules/strength.ts';

afterEach(resetCoaching);

const OWNER_ONLY = [
  t('exerciseHistory.records'),
  t('exerciseHistory.newRecord'),
  t('exerciseHistory.estimate', { model: 'Epley', version: 'v1' }),
  t('exerciseHistory.bestEstimate'),
  t('exerciseHistory.progress'),
];

describe.each(WIDTHS)('T-306 and T-309 at %i px', (width) => {
  test('the trainer view of a session with a workout grant shows the raw sets and no record, estimate or graph', async () => {
    const world = trainerWorld();
    const session = sessionOn(world, '2026-12-08');
    renderTrainer(world, { route: `${clientRoute(world)}/sesiune/${session.id}`, width });
    await screen.findByRole('heading', { level: 2, name: 'Ramat cu haltera' });
    expect(screen.getByText('30 kg × 10')).toBeTruthy();
    // The screen only: the signed-in trainer's own navigation names "Progres" too.
    const text = screen.getByRole('main').textContent ?? '';
    for (const owner of OWNER_ONLY) expect(text).not.toContain(owner);
    expect(screen.queryByRole('table')).toBeNull();
    // The exercise name is plain text for a trainer: no link to the client's exercise history.
    expect(screen.queryByRole('link', { name: 'Ramat cu haltera' })).toBeNull();
  });

  test("another account opening the client's exercise history finds none of the client's sets, records or estimates", async () => {
    const world = trainerWorld();
    const exerciseId = sessionOn(world, '2026-12-08').sets[0]?.exerciseId;
    expect(exerciseId).toBeTruthy();
    renderTrainer(world, {
      route: `/antrenamente/exercitiu/${exerciseId}`,
      width,
      data: { strength: fakeStrength(), zone: ZONE },
    });
    expect(await screen.findByText(t('exerciseHistory.empty'))).toBeTruthy();
    const text = screen.getByRole('main').textContent ?? '';
    for (const owner of OWNER_ONLY) expect(text).not.toContain(owner);
    expect(text).not.toContain('30 kg');
    expect(screen.queryByRole('table')).toBeNull();
  });
});
