// SCR-030 Connections (screens.md; ui-tests.md §3): UIAC-SCR030-01 (WP-050) and UIAC-SCR030-02 (WP-058) at 390 and
// 1280 px. UIAC-SCR030-03 and -04 prove F-090's client list and belong to WP-059.
import { screen, within } from '@testing-library/react';
import { describe, expect, test } from 'vitest';
import { href } from '../../../apps/web/src/app/router.tsx';
import { t } from '../../../apps/web/src/platform/i18n/index.ts';
import { ALEX, connection, fakeConsent, invitation } from '../fakes/consent.ts';
import { CLIENT, expectHeadingOutline, renderApp, WIDTHS } from '../setup.tsx';

const TRAINER = { id: ALEX.id, email: ALEX.email };

describe.each(WIDTHS)('SCR-030 at %i px', (width) => {
  test('UIAC-SCR030-01 no client and no pending invitation: "Invită un client" present, "Clienții mei" absent', async () => {
    renderApp({ route: '/conexiuni', width, account: CLIENT, data: { consent: fakeConsent() } });
    expect(screen.getByRole('heading', { level: 1, name: t('conn.title') })).toBeTruthy();
    expect(await screen.findByText(t('conn.noTrainers'))).toBeTruthy();
    expect(screen.getByRole('link', { name: t('conn.invite') }).getAttribute('href')).toBe(href('/conexiuni/invita'));
    expect(screen.getByRole('link', { name: t('conn.haveCode') }).getAttribute('href')).toBe(href('/invitatie'));
    expect(screen.queryByRole('heading', { name: t('conn.myClients') })).toBeNull();
    expectHeadingOutline();
  });

  test('UIAC-SCR030-01 one accepted client: "Clienții mei" lists it under the private label', async () => {
    const consent = fakeConsent({ me: TRAINER.id });
    consent.connections.push(
      connection(CLIENT.id, { myPosition: 'trainer', trainerId: TRAINER.id, clientLabel: 'Ana – luni/joi' }),
    );
    renderApp({ route: '/conexiuni', width, account: TRAINER, data: { consent } });
    expect(await screen.findByRole('heading', { level: 2, name: t('conn.myClients') })).toBeTruthy();
    expect(screen.getByText('Ana – luni/joi')).toBeTruthy();
  });

  test('UIAC-SCR030-01 F-067 a pending invitation alone shows "Clienții mei" and the pending count', async () => {
    const consent = fakeConsent({ me: TRAINER.id, invitations: [invitation()] });
    renderApp({ route: '/conexiuni', width, account: TRAINER, data: { consent } });
    expect(await screen.findByRole('heading', { level: 2, name: t('conn.myClients') })).toBeTruthy();
    expect(screen.getByText(t('conn.noClients'))).toBeTruthy();
    expect(screen.getByRole('link', { name: t('conn.pending', { n: '1' }) }).getAttribute('href')).toBe(
      href('/conexiuni/invitatii'),
    );
  });

  test('UIAC-SCR030-02 workouts shared: the trainer reads "Partajează cu tine: antrenamente", the client "Partajat: antrenamente"', async () => {
    const pair = connection(CLIENT.id);
    const asTrainer = fakeConsent({ me: TRAINER.id });
    asTrainer.connections.push({ ...pair, myPosition: 'trainer', clientLabel: 'Ana' });
    const first = renderApp({ route: '/conexiuni', width, account: TRAINER, data: { consent: asTrainer } });
    const shared = t('conn.sharedWithYou', { categories: t('category.workouts') });
    expect(await screen.findByText(shared, { exact: false })).toBeTruthy();
    first.unmount();

    const asClient = fakeConsent({ me: CLIENT.id });
    asClient.connections.push(pair);
    renderApp({ route: '/conexiuni', width, account: CLIENT, data: { consent: asClient } });
    const row = await screen.findByRole('link', { name: new RegExp(ALEX.name) });
    expect(within(row).getByText(t('conn.sharedWithTrainer', { categories: t('category.workouts') }))).toBeTruthy();
    expect(row.getAttribute('href')).toBe(href(`/conexiuni/antrenor/${pair.relationshipId}`));
  });
});
