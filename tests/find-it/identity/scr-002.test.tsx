// SCR-002 Account (screens.md; ui-tests.md §3): UIAC-SCR002-01 at 390 and 1280 px; the screen part of T-184 (sign-out
// drops the account and every screen that held server data) and of T-002 (a relaunch restores the device's session
// without a new sign-in), with the in-memory identity `data/` fake; UIAC-SCR002-02 (the draft warning, the draft kept)
// with the strength fake; sign-out drops the held invitation secret (UI-D25).
import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, test, vi } from 'vitest';
import { href } from '../../../apps/web/src/app/router.tsx';
import { t } from '../../../apps/web/src/platform/i18n/index.ts';
import { readCache } from '../../../apps/web/src/platform/read-cache/index.ts';
import { newDraft } from '../../../apps/web/src/domains/strength/index.ts';
import type { Uuid } from '../../../apps/web/src/shared/ids.ts';
import type { IanaZone, Instant } from '../../../apps/web/src/shared/time.ts';
import { fakeIdentity } from '../fakes/identity.ts';
import { fakeStrength } from '../fakes/strength.ts';
import { CLIENT, expectHeadingOutline, renderApp, WIDTHS } from '../setup.tsx';

const appPath = () => `${window.location.pathname}${window.location.search}`;
const stored = { accountId: CLIENT.id, email: CLIENT.email, expiresAt: '2027-01-07T10:00:00.000Z' as Instant };

describe.each(WIDTHS)('SCR-002 at %i px', (width) => {
  test('UIAC-SCR002-01 a signed-in account finds "Cont: {email}", the import link and the export link', async () => {
    renderApp({ route: '/cont', width, account: CLIENT, data: { identity: fakeIdentity({ stored }) } });
    expect(screen.getByRole('heading', { level: 1, name: t('account.title') })).toBeTruthy();
    expect(await screen.findByText(t('account.signedInAs', { email: CLIENT.email }))).toBeTruthy();
    const links = screen.getByRole('navigation', { name: t('account.title') });
    expect(links).toBeTruthy();
    expect(screen.getByRole('link', { name: t('account.import') }).getAttribute('href')).toBe(href('/cont/import'));
    expect(screen.getByRole('link', { name: t('account.export') }).getAttribute('href')).toBe(href('/cont/export'));
    expect(screen.getByRole('button', { name: t('account.signOut') })).toBeTruthy();
    expectHeadingOutline();
  });

  test('G-028 sign-out clears the last-loaded read cache', async () => {
    readCache.set(CLIENT.id, 'food-day:2026-12-08', { entries: [] });
    const { user } = renderApp({
      route: '/cont',
      width,
      account: CLIENT,
      data: { identity: fakeIdentity({ stored }) },
    });
    await screen.findByText(t('account.signedInAs', { email: CLIENT.email }));
    expect(readCache.size()).toBe(1);
    await user.click(screen.getByRole('button', { name: t('account.signOut') }));
    await screen.findByRole('heading', { level: 1, name: t('auth.title') });
    expect(readCache.size()).toBe(0);
  });

  test('T-184 sign-out ends the session, opens SCR-001 and leaves no account data on screen', async () => {
    const identity = fakeIdentity({ stored });
    const { user } = renderApp({ route: '/cont', width, account: CLIENT, data: { identity } });
    await screen.findByText(t('account.signedInAs', { email: CLIENT.email }));
    await user.click(screen.getByRole('button', { name: t('account.signOut') }));
    expect(await screen.findByRole('heading', { level: 1, name: t('auth.title') })).toBeTruthy();
    expect(identity.calls).toContain('signOut');
    expect(identity.session).toBeNull();
    expect(screen.queryByText(CLIENT.email, { exact: false })).toBeNull();
    expect(screen.queryByRole('navigation')).toBeNull();
    expect(screen.queryByRole('link', { name: t('nav.account') })).toBeNull();
    expect(screen.queryByText(t('auth.expired'))).toBeNull();
    expect(appPath()).toBe('/autentificare');
  });

  test('UIAC-SCR002-02 with a draft on the device, "Ieși din cont" first warns; after confirming the draft is still stored', async () => {
    const identity = fakeIdentity({ stored });
    const strength = fakeStrength();
    const draft = newDraft({
      accountId: CLIENT.id,
      sessionId: 'cccccccc-0000-4000-8000-000000000001' as Uuid,
      now: '2026-12-08T08:00:00.000Z' as Instant,
      zone: 'Europe/Bucharest' as IanaZone,
    });
    strength.draft = draft;
    const { user } = renderApp({ route: '/cont', width, account: CLIENT, data: { identity, strength } });
    await user.click(await screen.findByRole('button', { name: t('account.signOut') }));
    const dialog = await screen.findByRole('alertdialog');
    expect(within(dialog).getByText(t('account.signOutDraft'))).toBeTruthy();
    expect(identity.calls).not.toContain('signOut');
    // "Anulează" keeps the session.
    await user.click(within(dialog).getByRole('button', { name: t('action.cancel') }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect(identity.calls).not.toContain('signOut');
    await user.click(screen.getByRole('button', { name: t('account.signOut') }));
    await user.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', { name: t('account.signOut') }),
    );
    expect(await screen.findByRole('heading', { level: 1, name: t('auth.title') })).toBeTruthy();
    expect(identity.calls).toContain('signOut');
    expect(strength.draft).toEqual(draft);
  });

  test('UI-D25 sign-out drops the held invitation secret and the acceptance note from the tab', async () => {
    const identity = fakeIdentity({ stored });
    const { user } = renderApp({ route: '/cont', width, account: CLIENT, data: { identity } });
    window.sessionStorage.setItem('ritm.invitation', JSON.stringify({ code: 'ABCDE-FGHIJ' }));
    window.sessionStorage.setItem('ritm.invitation.accepted', '{}');
    await user.click(await screen.findByRole('button', { name: t('account.signOut') }));
    expect(await screen.findByRole('heading', { level: 1, name: t('auth.title') })).toBeTruthy();
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(window.sessionStorage.getItem('ritm.invitation')).toBeNull();
    expect(window.sessionStorage.getItem('ritm.invitation.accepted')).toBeNull();
  });

  test('T-184 sign-out works offline: the device session ends and SCR-001 opens', async () => {
    const online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    const identity = fakeIdentity({ stored });
    const { user } = renderApp({ route: '/cont', width, account: CLIENT, data: { identity } });
    await user.click(screen.getByRole('button', { name: t('account.signOut') }));
    expect(await screen.findByRole('heading', { level: 1, name: t('auth.title') })).toBeTruthy();
    expect(identity.session).toBeNull();
    online.mockRestore();
  });

  test('T-002 a relaunch restores the device session: /cont opens with no sign-in, and pending commands are resent (D-427)', async () => {
    const identity = fakeIdentity({ stored });
    const resendPending = vi.fn(async () => undefined);
    renderApp({ route: '/cont', width, account: 'restore', data: { identity, resendPending } });
    expect(await screen.findByRole('heading', { level: 1, name: t('account.title') })).toBeTruthy();
    expect(identity.calls[0]).toBe('restoreSession');
    expect(screen.queryByRole('heading', { name: t('auth.title') })).toBeNull();
    expect(resendPending).toHaveBeenCalledWith(CLIENT.id);
  });

  test('T-002 with no session on the device, a relaunch on /cont opens sign-in with next=/cont', async () => {
    renderApp({ route: '/cont', width, account: 'restore', data: { identity: fakeIdentity() } });
    expect(await screen.findByRole('heading', { level: 1, name: t('auth.title') })).toBeTruthy();
    await waitFor(() => expect(appPath()).toBe(`/autentificare?next=${encodeURIComponent('/cont')}`));
  });
});

// T-297 (WP-083, LEG-04, ADR-027): the privacy notice and About are reachable from the account screen.
describe.each(WIDTHS)('SCR-002 legal links at %i px', (width) => {
  test('T-297 UIAC-SCR002-05 Cont links to the privacy notice and to About', async () => {
    const { user } = renderApp({ route: '/cont', width, account: CLIENT, data: { identity: fakeIdentity() } });
    const privacy = await screen.findByRole('link', { name: t('legal.privacyLink') });
    expect(privacy.getAttribute('href')).toBe(href('/confidentialitate'));
    await user.click(screen.getByRole('link', { name: t('legal.aboutLink') }));
    expect(await screen.findByRole('heading', { level: 1, name: t('legal.about.title') })).toBeTruthy();
    expect(appPath()).toBe('/despre');
  });
});
