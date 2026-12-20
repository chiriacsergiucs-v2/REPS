// T-201 in jsdom for the F-054, F-098 and F-031 gates (Tasks 245, 761 and 197): with the feature off, the route's screen
// is not reachable by URL (SCR-003 shows), and the link or card that leads to it is absent; with the feature on, the
// link is there. The feature constants are plain globals in the test run, so each case stubs them for one render; the
// route table itself is covered by tests/ui/app/feature-routes-off.test.ts, and the bundle by tests/build/bundle-presence.test.ts.
import { screen } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { t } from '@reps/i18n';
import { tReassign } from '../../../packages/i18n/src/ro-reassign.ts';
import { tWidgets } from '../../../packages/i18n/src/ro-widgets.ts';
import { href } from '../../../apps/web/src/app/router.tsx';
import { connection, fakeConsent } from '../fakes/consent.ts';
import { fakeFood } from '../fakes/food.ts';
import { fakeStrength } from '../fakes/strength.ts';
import { CLIENT, renderApp, WIDTHS } from '../setup.tsx';
import { TRAINER } from '../coaching/coaching-render.tsx';
import { renderStrength, resetStrength } from '../strength/strength-render.tsx';

afterEach(async () => {
  vi.unstubAllGlobals();
  await resetStrength();
});

const notFound = () => screen.findByRole('heading', { level: 1, name: t('notFound.title') });

describe.each(WIDTHS)('T-201 gates at %i px', (width) => {
  function history(): { route: string; strength: ReturnType<typeof fakeStrength> } {
    const strength = fakeStrength();
    const bench = strength.seedExercise('Împins la piept');
    strength.seedSession({ date: '2026-12-07', sets: [{ exercise: bench, load: '100', unit: 'kg', reps: 5 }] });
    return { route: `/antrenamente/exercitiu/${bench.id}`, strength };
  }

  test('F-054 on: SCR-060 links to the reassign screen', async () => {
    const { route, strength } = history();
    renderStrength({ route, width, strength });
    const link = await screen.findByRole('link', { name: tReassign('strength.reassign.link') });
    expect(link.getAttribute('href')).toBe(href(`${route}/muta-seturi`));
  });

  test('F-054 off: SCR-060 carries no link and the reassign URL is not found', async () => {
    vi.stubGlobal('__FEATURE_F_054__', false);
    const { route, strength } = history();
    renderStrength({ route, width, strength });
    await screen.findByRole('heading', { level: 1, name: 'Împins la piept' });
    expect(screen.queryByRole('link', { name: tReassign('strength.reassign.link') })).toBeNull();
    await resetStrength();
    renderStrength({ route: `${route}/muta-seturi`, width, strength });
    expect(await notFound()).toBeTruthy();
    expect(screen.queryByText(tReassign('strength.reassign.title'))).toBeNull();
  });

  test('F-098 on: SCR-030 links an account with a client to the trainer home', async () => {
    const consent = fakeConsent({ me: TRAINER.id });
    consent.connections.push(connection(CLIENT.id, { myPosition: 'trainer', trainerId: TRAINER.id }));
    renderApp({ route: '/conexiuni', width, account: TRAINER, data: { consent } });
    const link = await screen.findByRole('link', { name: tWidgets('conn.trainerHome') });
    expect(link.getAttribute('href')).toBe(href('/conexiuni/panou'));
  });

  test('F-098 off: SCR-030 carries no trainer home link and the URL is not found', async () => {
    vi.stubGlobal('__FEATURE_F_098__', false);
    const consent = fakeConsent({ me: TRAINER.id });
    consent.connections.push(connection(CLIENT.id, { myPosition: 'trainer', trainerId: TRAINER.id }));
    const first = renderApp({ route: '/conexiuni', width, account: TRAINER, data: { consent } });
    expect(await screen.findByRole('heading', { level: 2, name: t('conn.myClients') })).toBeTruthy();
    expect(screen.queryByRole('link', { name: tWidgets('conn.trainerHome') })).toBeNull();
    first.unmount();
    renderApp({ route: '/conexiuni/panou', width, account: TRAINER, data: { consent } });
    expect(await notFound()).toBeTruthy();
    expect(screen.queryByRole('heading', { name: tWidgets('trainerHome.title') })).toBeNull();
  });

  test('F-031 is off in every build: the food day has no suggestions card and /mancare/rutine is not found', async () => {
    const food = fakeFood();
    const first = renderApp({ route: '/mancare/2026-12-08', width, account: CLIENT, data: { food } });
    expect(await screen.findByRole('heading', { level: 1 })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: t('food.suggestions.heading') })).toBeNull();
    expect(screen.queryByRole('link', { name: t('food.routine.title') })).toBeNull();
    expect(screen.queryByRole('button', { name: t('food.routine.add') })).toBeNull();
    first.unmount();
    renderApp({ route: '/mancare/rutine', width, account: CLIENT, data: { food } });
    expect(await notFound()).toBeTruthy();
    expect(screen.queryByRole('heading', { name: t('food.routine.title') })).toBeNull();
  });
});
