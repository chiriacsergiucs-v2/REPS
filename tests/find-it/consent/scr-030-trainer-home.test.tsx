// SCR-030 Connections, the "Panou antrenor" link (F-098, Task 761; UIAC-SCR030-05, AC-F098-11, UI-D01) at 390 and 1280 px:
// with no client relationship and no pending invitation the link is absent; with one accepted client, or with one pending
// invitation alone, it is found under "Clienții mei" and opens SCR-069 at `/conexiuni/panou`. With F-098 off the link is
// absent: tests/find-it/app/feature-gates-off.test.tsx.
import { screen, within } from '@testing-library/react';
import { describe, expect, test } from 'vitest';
import { t } from '@reps/i18n';
import { tWidgets } from '../../../packages/i18n/src/ro-widgets.ts';
import { href } from '../../../apps/web/src/app/router.tsx';
import { ALEX, connection, fakeConsent, invitation } from '../fakes/consent.ts';
import { CLIENT, expectHeadingOutline, renderApp, WIDTHS } from '../setup.tsx';
import { appPath } from './helpers.ts';
import '../modules/consent.ts';
import '../modules/coaching.ts';

const TRAINER = { id: ALEX.id, email: ALEX.email };
const LINK = () => tWidgets('conn.trainerHome');

describe.each(WIDTHS)('SCR-030 trainer home link at %i px', (width) => {
  test('UIAC-SCR030-05 no client and no pending invitation: "Panou antrenor" is absent', async () => {
    renderApp({ route: '/conexiuni', width, account: TRAINER, data: { consent: fakeConsent({ me: TRAINER.id }) } });
    expect(await screen.findByText(t('conn.noTrainers'))).toBeTruthy();
    expect(screen.queryByRole('link', { name: LINK() })).toBeNull();
    expect(screen.queryByRole('heading', { name: t('conn.myClients') })).toBeNull();
    expectHeadingOutline();
  });

  test('UIAC-SCR030-05 AC-F098-11 one accepted client: the link is found under "Ca antrenor" and opens SCR-069', async () => {
    const consent = fakeConsent({ me: TRAINER.id });
    consent.connections.push(
      connection(CLIENT.id, { myPosition: 'trainer', trainerId: TRAINER.id, clientLabel: 'Ana – luni/joi' }),
    );
    const { user } = renderApp({ route: '/conexiuni', width, account: TRAINER, data: { consent } });
    const asTrainer = await screen.findByRole('heading', { level: 2, name: t('conn.asTrainer') });
    const link = within(asTrainer.closest('section') as HTMLElement).getByRole('link', { name: LINK() });
    expect(link.getAttribute('href')).toBe(href('/conexiuni/panou'));
    await user.click(link);
    expect(await screen.findByRole('heading', { level: 1, name: tWidgets('trainerHome.title') })).toBeTruthy();
    expect(appPath()).toBe(href('/conexiuni/panou'));
  });

  test('UIAC-SCR030-05 one pending invitation and no client: the link is found and opens SCR-069', async () => {
    const consent = fakeConsent({ me: TRAINER.id, invitations: [invitation({ trainerId: TRAINER.id })] });
    const { user } = renderApp({ route: '/conexiuni', width, account: TRAINER, data: { consent } });
    const link = await screen.findByRole('link', { name: LINK() });
    expect(link.getAttribute('href')).toBe(href('/conexiuni/panou'));
    await user.click(link);
    expect(await screen.findByRole('heading', { level: 1, name: tWidgets('trainerHome.title') })).toBeTruthy();
    // The account has no client: the layout loads and My clients says so (UI-D01).
    expect(await screen.findByText(t('conn.noClients'))).toBeTruthy();
  });

  test('a client account (it has a trainer, no client) sees no "Panou antrenor"', async () => {
    const consent = fakeConsent({ me: CLIENT.id });
    consent.connections.push(connection(CLIENT.id));
    renderApp({ route: '/conexiuni', width, account: CLIENT, data: { consent } });
    expect(await screen.findByRole('link', { name: new RegExp(ALEX.name) })).toBeTruthy();
    expect(screen.queryByRole('link', { name: LINK() })).toBeNull();
  });
});
