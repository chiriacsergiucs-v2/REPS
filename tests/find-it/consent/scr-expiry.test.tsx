// Invitation expiry (WP-053, G-025, OPEN-305 answered: seven days, D-462). T-088 (AC-F020-06): an expired invitation
// shows "expired" to the client and the trainer can reissue it; T-163 (AC-F067-02, BR-043): the pending list labels
// each item valid or expired. The server side (the seven-day period, the view columns, the expired answer of preview
// and accept) is supabase/tests/consent_invitations.sql; here the screens show what the fake answers as the server would.
import { screen } from '@testing-library/react';
import { describe, expect, test } from 'vitest';
import { t } from '@reps/i18n';
import type { Instant } from '@reps/shared/time';
import { ALEX, CODE, TOKEN, afterSevenDays, fakeConsent, invitation } from '../fakes/consent.ts';
import { CLIENT, expectHeadingOutline, renderApp, WIDTHS } from '../setup.tsx';

const TRAINER = { id: ALEX.id, email: ALEX.email };
const NOW = '2026-12-08T10:00:00.000Z' as Instant; // the find-it clock (setup.tsx) and the fake's server clock
const EXPIRED_AT = '2026-12-07T09:00:00.000Z' as Instant;
const VALID_AT = '2026-12-12T09:00:00.000Z' as Instant;

describe('the seven-day period', () => {
  test('D-462 an invitation expires exactly seven days after it is issued', () => {
    expect(afterSevenDays('2026-12-01T09:00:00.000Z' as Instant)).toBe('2026-12-08T09:00:00.000Z');
  });
});

describe.each(WIDTHS)('invitation expiry at %i px', (width) => {
  test('T-088 UIAC-SCR032-02 an expired link shows "expired", no trainer identity and no checkbox', async () => {
    const consent = fakeConsent({ invitations: [invitation({ expiresAt: EXPIRED_AT })] });
    renderApp({ route: `/invitatie#${TOKEN}`, width, account: CLIENT, data: { consent } });
    expect(await screen.findByText(t('inv.expired'))).toBeTruthy();
    expect(screen.queryByText(t('inv.noLongerValid'))).toBeNull();
    expect(screen.queryByRole('checkbox')).toBeNull();
    expect(screen.queryByText(ALEX.email, { exact: false })).toBeNull();
    expectHeadingOutline();
  });

  test('T-088 UIAC-SCR031-01 an expired typed code shows "expired" on the code screen', async () => {
    const consent = fakeConsent({ invitations: [invitation({ expiresAt: EXPIRED_AT })] });
    const { user } = renderApp({ route: '/invitatie', width, account: CLIENT, data: { consent } });
    await user.type(screen.getByLabelText(t('code.label')), CODE);
    await user.click(screen.getByRole('button', { name: t('action.continue') }));
    expect(await screen.findByText(t('inv.expired'))).toBeTruthy();
  });

  test('T-088 a link that has not reached its expiry still opens', async () => {
    const consent = fakeConsent({ invitations: [invitation({ expiresAt: VALID_AT })] });
    renderApp({ route: `/invitatie#${TOKEN}`, width, account: CLIENT, data: { consent } });
    expect(await screen.findByRole('button', { name: t('inv.accept') })).toBeTruthy();
    expect(screen.queryByText(t('inv.expired'))).toBeNull();
  });

  test('T-088 AC-F020-06 the trainer reissues an expired invitation and the new link is valid for seven days', async () => {
    const row = invitation({ expiresAt: EXPIRED_AT });
    const consent = fakeConsent({ me: TRAINER.id, invitations: [row] });
    const { user } = renderApp({ route: '/conexiuni/invitatii', width, account: TRAINER, data: { consent } });
    expect(await screen.findByText(t('pending.expired'))).toBeTruthy();
    await user.click(screen.getByRole('button', { name: t('pending.reissueFor', { label: row.label }) }));
    await user.click(screen.getByRole('button', { name: t('pending.reissue') }));
    expect(await screen.findByLabelText(t('invite.link'))).toBeTruthy();
    expect(row.status).toBe('replaced');
    const next = consent.invitations.find((i) => i.status === 'pending');
    expect(next?.expiresAt).toBe(afterSevenDays(NOW));
  });

  test('T-163 UIAC-SCR041-02 each pending item is labelled valid beside "În așteptare", or expired alone', async () => {
    const consent = fakeConsent({
      me: TRAINER.id,
      invitations: [
        invitation({ label: 'Ana – luni/joi', expiresAt: VALID_AT }),
        invitation({ label: 'Bogdan', expiresAt: EXPIRED_AT }),
      ],
    });
    renderApp({ route: '/conexiuni/invitatii', width, account: TRAINER, data: { consent } });
    const ana = (await screen.findByRole('heading', { level: 2, name: 'Ana – luni/joi' })).closest('li');
    const bogdan = screen.getByRole('heading', { level: 2, name: 'Bogdan' }).closest('li');
    expect(ana?.textContent).toContain(t('pending.valid'));
    expect(ana?.textContent).not.toContain(t('pending.expired'));
    expect(bogdan?.textContent).toContain(t('pending.expired'));
    expect(bogdan?.textContent).not.toContain(t('pending.valid'));
    expect(bogdan?.textContent).not.toContain(t('pending.status'));
    expect(ana?.textContent).toContain(t('pending.status'));
    // An expired row can still be reissued or cancelled.
    expect(screen.getByRole('button', { name: t('pending.cancelFor', { label: 'Bogdan' }) })).toBeTruthy();
    expect(document.body.textContent ?? '').not.toMatch(/trimisă|livrată|văzută|deschisă/i);
  });
});
