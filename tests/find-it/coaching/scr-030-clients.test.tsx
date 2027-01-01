// SCR-030 client list of a trainer (screens.md; ui-tests.md §3): UIAC-SCR030-03 and -04 (F-090, WP-059) at 390 and
// 1280 px. The list holds accepted connections only; each row opens SCR-042.
import { screen, within } from '@testing-library/react';
import { describe, expect, test } from 'vitest';
import { href } from '../../../apps/web/src/app/router.tsx';
import { t } from '@reps/i18n';
import type { AccountId } from '@reps/shared/ids';
import { connection, fakeConsent, invitation } from '../fakes/consent.ts';
import { renderApp, WIDTHS } from '../setup.tsx';
import { TRAINER } from './coaching-render.tsx';
import { sectionOf } from './coaching-render.tsx';
import '../modules/coaching.ts';
import '../modules/consent.ts';

const A = '0a0a0a0a-0000-4000-8000-00000000000a' as AccountId;
const B = '0a0a0a0a-0000-4000-8000-00000000000b' as AccountId;
const T2 = '0c0c0c0c-0000-4000-8000-0000000000b2' as AccountId;

describe.each(WIDTHS)('SCR-030 trainer client list at %i px', (width) => {
  test("UIAC-SCR030-03 T1 sees only its own client A; nothing of T2's client B", async () => {
    const consent = fakeConsent({ me: TRAINER.id });
    const a = connection(A, { myPosition: 'trainer', trainerId: TRAINER.id, clientLabel: 'Ana – luni/joi' });
    consent.connections.push(a);
    consent.connections.push(
      connection(B, { myPosition: 'trainer', trainerId: T2, clientLabel: 'Bogdan', clientEmail: 'bogdan@exemplu.ro' }),
    );
    renderApp({ route: '/conexiuni', width, account: TRAINER, data: { consent } });
    const heading = await screen.findByRole('heading', { level: 2, name: t('conn.myClients') });
    const section = sectionOf(heading);
    const row = within(section).getByRole('link', { name: /Ana – luni\/joi/ });
    expect(row.getAttribute('href')).toBe(href(`/conexiuni/client/${a.relationshipId}`));
    expect(screen.queryByText(/Bogdan/)).toBeNull();
    expect(screen.queryByText(/bogdan@exemplu\.ro/)).toBeNull();
  });

  test('UIAC-SCR030-04 A and B listed with their shared categories; pending C only behind "Invitații în așteptare"', async () => {
    const consent = fakeConsent({
      me: TRAINER.id,
      invitations: [invitation({ trainerId: TRAINER.id, label: 'Cristi' })],
    });
    consent.connections.push(connection(A, { myPosition: 'trainer', trainerId: TRAINER.id, clientLabel: 'Ana' }));
    consent.connections.push(
      connection(B, {
        myPosition: 'trainer',
        trainerId: TRAINER.id,
        clientLabel: 'Bogdan',
        grants: { workouts: { state: 'not_shared', version: 1 }, nutrition: { state: 'shared', version: 1 } },
      }),
    );
    renderApp({ route: '/conexiuni', width, account: TRAINER, data: { consent } });
    const section = sectionOf(await screen.findByRole('heading', { level: 2, name: t('conn.myClients') }));
    const ana = within(section).getByRole('link', { name: /Ana/ });
    const bogdan = within(section).getByRole('link', { name: /Bogdan/ });
    expect(
      within(ana).getByText(t('conn.sharedWithYou', { categories: t('category.workouts') }), { exact: false }),
    ).toBeTruthy();
    expect(
      within(bogdan).getByText(t('conn.sharedWithYou', { categories: t('category.food') }), { exact: false }),
    ).toBeTruthy();
    expect(screen.queryByText('Cristi')).toBeNull();
    const asTrainer = sectionOf(screen.getByRole('heading', { level: 2, name: t('conn.asTrainer') }));
    expect(within(asTrainer).getByRole('link', { name: t('conn.pending', { n: '1' }) })).toBeTruthy();
  });
});
