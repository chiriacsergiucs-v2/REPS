// SCR-041 Pending invitations (screens.md; ui-tests.md §3): UIAC-SCR041-01..04 at 390 and 1280 px; the valid/expired
// labels are T-163 in scr-expiry.test.tsx (D-462). T-162 (AC-F067-01) and T-164 (AC-F067-03) are proved on
// the server in supabase/tests/consent_invitations.sql; here the screen shows what the list returns. T-165
// (AC-F067-04), T-087 (reissue, AC-F020-05) and T-093 (cancel).
import { screen, waitFor } from '@testing-library/react';
import { describe, expect, test, vi } from 'vitest';
import { t } from '@reps/i18n';
import { err } from '@reps/shared/result';
import { ALEX, fakeConsent, invitation } from '../fakes/consent.ts';
import { expectHeadingOutline, renderApp, WIDTHS } from '../setup.tsx';

const TRAINER = { id: ALEX.id, email: ALEX.email };
const OTHER = '0d0d0d0d-0000-4000-8000-0000000000b2' as typeof ALEX.id;

describe.each(WIDTHS)('SCR-041 at %i px', (width) => {
  test("UIAC-SCR041-01 T-162 T1 finds only T1's labels", async () => {
    const consent = fakeConsent({
      me: TRAINER.id,
      invitations: [invitation({ label: 'Ana – luni/joi' }), invitation({ label: 'Bogdan', trainerId: OTHER })],
    });
    renderApp({ route: '/conexiuni/invitatii', width, account: TRAINER, data: { consent } });
    expect(await screen.findByRole('heading', { level: 2, name: 'Ana – luni/joi' })).toBeTruthy();
    expect(screen.queryByText('Bogdan')).toBeNull();
    expectHeadingOutline();
  });

  test('UIAC-SCR041-02 T-165 no pending item says sent, delivered, seen or opened', async () => {
    const consent = fakeConsent({ me: TRAINER.id, invitations: [invitation({ reissueCount: 2 })] });
    renderApp({ route: '/conexiuni/invitatii', width, account: TRAINER, data: { consent } });
    expect(await screen.findByText(t('pending.status'))).toBeTruthy();
    expect(screen.getByText(/Creată pe 6 dec\. · 2 linkuri noi/)).toBeTruthy();
    expect(document.body.textContent ?? '').not.toMatch(/trimisă|livrată|văzută|deschisă/i);
    expect(screen.getByText(t('pending.valid'))).toBeTruthy();
  });

  test('UIAC-SCR041-03 no pending invitation: "Nicio invitație în așteptare"', async () => {
    renderApp({
      route: '/conexiuni/invitatii',
      width,
      account: TRAINER,
      data: { consent: fakeConsent({ me: TRAINER.id }) },
    });
    expect(await screen.findByText(t('pending.empty'))).toBeTruthy();
  });

  test('UIAC-SCR041-04 an invitation accepted elsewhere: confirming a new link removes the row and announces it', async () => {
    const row = invitation();
    const consent = fakeConsent({ me: TRAINER.id, invitations: [row] });
    const { user } = renderApp({ route: '/conexiuni/invitatii', width, account: TRAINER, data: { consent } });
    await user.click(await screen.findByRole('button', { name: t('pending.reissueFor', { label: row.label }) }));
    row.status = 'accepted';
    expect(screen.getByRole('alertdialog', { name: t('pending.reissueConfirm') })).toBeTruthy();
    await user.click(screen.getByRole('button', { name: t('pending.reissue') }));
    expect(await screen.findByText(t('pending.gone'))).toBeTruthy();
    await waitFor(() => expect(screen.queryByRole('heading', { level: 2, name: row.label })).toBeNull());
  });

  test('a new link with no answer says so, and a second try resends the same operation id', async () => {
    const row = invitation();
    const consent = fakeConsent({ me: TRAINER.id, invitations: [row] });
    const send = vi.spyOn(consent, 'reissueInvitation').mockResolvedValueOnce(err({ kind: 'unconfirmed' }));
    const { user } = renderApp({ route: '/conexiuni/invitatii', width, account: TRAINER, data: { consent } });
    for (const tries of [1, 2]) {
      await user.click(await screen.findByRole('button', { name: t('pending.reissueFor', { label: row.label }) }));
      await user.click(screen.getByRole('button', { name: t('pending.reissue') }));
      await waitFor(() => expect(send).toHaveBeenCalledTimes(tries));
      if (tries === 1) expect(await screen.findByText(t('state.unconfirmed'))).toBeTruthy();
    }
    expect(send.mock.calls[1]).toEqual(send.mock.calls[0]);
  });

  test('T-087 "Creează un link nou" shows a new link once and the old token is replaced', async () => {
    const row = invitation();
    const consent = fakeConsent({ me: TRAINER.id, invitations: [row] });
    const { user } = renderApp({ route: '/conexiuni/invitatii', width, account: TRAINER, data: { consent } });
    await user.click(await screen.findByRole('button', { name: t('pending.reissueFor', { label: row.label }) }));
    await user.click(screen.getByRole('button', { name: t('pending.reissue') }));
    const link = (await screen.findByLabelText(t('invite.link'))) as HTMLTextAreaElement;
    expect(link.value).not.toContain(row.token);
    expect(row.status).toBe('replaced');
    expect(await screen.findByText(/1 link nou/)).toBeTruthy();
  });

  test('T-093 "Anulează invitația" asks first, then the row leaves the list', async () => {
    const row = invitation();
    const consent = fakeConsent({ me: TRAINER.id, invitations: [row] });
    const { user } = renderApp({ route: '/conexiuni/invitatii', width, account: TRAINER, data: { consent } });
    await user.click(await screen.findByRole('button', { name: t('pending.cancelFor', { label: row.label }) }));
    expect(screen.getByRole('alertdialog', { name: t('pending.cancelConfirm', { label: row.label }) })).toBeTruthy();
    await user.click(screen.getByRole('button', { name: t('pending.cancel') }));
    expect(await screen.findByText(t('pending.empty'))).toBeTruthy();
    expect(row.status).toBe('cancelled');
  });

  test('cancelling an invitation takes its new link off the screen', async () => {
    const row = invitation();
    const consent = fakeConsent({ me: TRAINER.id, invitations: [row] });
    const { user } = renderApp({ route: '/conexiuni/invitatii', width, account: TRAINER, data: { consent } });
    await user.click(await screen.findByRole('button', { name: t('pending.reissueFor', { label: row.label }) }));
    await user.click(screen.getByRole('button', { name: t('pending.reissue') }));
    expect(await screen.findByRole('textbox', { name: t('invite.link') })).toBeTruthy();
    await user.click(await screen.findByRole('button', { name: t('pending.cancelFor', { label: row.label }) }));
    await user.click(screen.getByRole('button', { name: t('pending.cancel') }));
    expect(await screen.findByText(t('pending.empty'))).toBeTruthy();
    expect(screen.queryByRole('textbox', { name: t('invite.link') })).toBeNull();
  });
});
