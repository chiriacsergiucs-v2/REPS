// T-201 in jsdom for the F-098 and F-031 gates (Tasks 761 and 197): with the feature off, the route's screen
// is not reachable by URL (SCR-003 shows), and the link or card that leads to it is absent; with the feature on, the
// link is there. The feature constants are plain globals in the test run, so each case stubs them for one render; the
// route table itself is covered by tests/ui/app/feature-routes-off.test.ts, and the bundle by tests/build/bundle-presence.test.ts.
import { screen } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { t } from '@reps/i18n';
import { tWidgets } from '../../../packages/i18n/src/ro-widgets.ts';
import { href } from '../../../apps/web/src/app/router.tsx';
import { connection, fakeConsent } from '../fakes/consent.ts';
import { fakeFood } from '../fakes/food.ts';
import { CLIENT, renderApp, WIDTHS } from '../setup.tsx';
import { TRAINER } from '../coaching/coaching-render.tsx';
import { resetStrength } from '../strength/strength-render.tsx';
import '../modules/all.ts';

afterEach(async () => {
  vi.unstubAllGlobals();
  await resetStrength();
});

const notFound = () => screen.findByRole('heading', { level: 1, name: t('notFound.title') });

describe.each(WIDTHS)('T-201 gates at %i px', (width) => {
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

  test('with F-031 off: the food day has no suggestions card and /mancare/rutine is not found', async () => {
    vi.stubGlobal('__FEATURE_F_031__', false);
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
