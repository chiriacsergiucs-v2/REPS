// SCR-031 Invitation code (screens.md; ui-tests.md §3): UIAC-SCR031-01, UIAC-SCR031-02 at 390 and 1280 px, and the
// SCR-001 entry UIAC-SCR001-05 now that the route exists (RV3-013). The code path of T-004 (AC-F001-04): a typed code
// opens the invitation on the same path with no URL change.
import { screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';
import { t } from '@reps/i18n';
import { ALEX, CODE, fakeConsent, invitation } from '../fakes/consent.ts';
import { CLIENT, expectHeadingOutline, renderApp, WIDTHS } from '../setup.tsx';
import { appPath, signIn } from './helpers.ts';
import '../modules/consent.ts';
import '../modules/identity.ts';

const online = (value: boolean) => Object.defineProperty(navigator, 'onLine', { configurable: true, value });

afterEach(() => online(true));

describe.each(WIDTHS)('SCR-031 at %i px', (width) => {
  test('UIAC-SCR031-01 T-091 an unknown code shows "Codul nu este valid…"', async () => {
    const consent = fakeConsent({ invitations: [invitation()] });
    const { user } = renderApp({ route: '/invitatie', width, account: CLIENT, data: { consent } });
    expect(screen.getByRole('heading', { level: 1, name: t('code.title') })).toBeTruthy();
    await user.type(screen.getByLabelText(t('code.label')), 'ZZZZZ-ZZZZZ');
    await user.click(screen.getByRole('button', { name: t('action.continue') }));
    expect(await screen.findByText(t('code.invalid'))).toBeTruthy();
    expect(screen.getByLabelText(t('code.label')).getAttribute('aria-invalid')).toBe('true');
    expectHeadingOutline();
  });

  test('the code field asks the on-screen keyboard for capitals (autocapitalize="characters")', () => {
    renderApp({ route: '/invitatie', width, account: CLIENT, data: { consent: fakeConsent() } });
    expect(screen.getByLabelText(t('code.label')).getAttribute('autocapitalize')).toBe('characters');
  });

  test('UIAC-SCR031-01 T-091 a malformed code is refused on the device without a request', async () => {
    const consent = fakeConsent({ invitations: [invitation()] });
    const { user } = renderApp({ route: '/invitatie', width, account: CLIENT, data: { consent } });
    await user.type(screen.getByLabelText(t('code.label')), 'abc');
    await user.click(screen.getByRole('button', { name: t('action.continue') }));
    expect(await screen.findByText(t('code.invalid'))).toBeTruthy();
    expect(consent.calls).toEqual([]);
  });

  test('UIAC-SCR031-02 offline: "Fără conexiune. Încearcă din nou când ai internet." and no "Modificarea"', async () => {
    const consent = fakeConsent({ invitations: [invitation()] });
    const { user } = renderApp({ route: '/invitatie', width, account: CLIENT, data: { consent } });
    online(false);
    await user.type(screen.getByLabelText(t('code.label')), CODE);
    await user.click(screen.getByRole('button', { name: t('action.continue') }));
    expect(await screen.findByText(t('error.offlineAction'))).toBeTruthy();
    expect(screen.queryByText(/Modificarea/)).toBeNull();
    expect(consent.calls).toEqual([]);
  });

  test('T-004 a typed code (lower case, with a dash) opens SCR-032 on the same path', async () => {
    const consent = fakeConsent({ invitations: [invitation()] });
    const { user } = renderApp({ route: '/invitatie', width, account: CLIENT, data: { consent } });
    await user.type(screen.getByLabelText(t('code.label')), 'k7q4m-zx2pa');
    await user.click(screen.getByRole('button', { name: t('action.continue') }));
    expect(await screen.findByRole('heading', { level: 1, name: t('inv.title', { trainer: ALEX.name }) })).toBeTruthy();
    expect(appPath()).toBe('/invitatie');
    expect(consent.calls.map((c) => c.name)).toEqual(['previewInvitation']);
  });

  test('UIAC-SCR001-05 T-004 "Am un cod de invitație" on sign-in leads to "Cod de invitație" after sign-in', async () => {
    const { user } = renderApp({ route: '/autentificare', width, data: { consent: fakeConsent() } });
    await user.click(screen.getByRole('link', { name: t('conn.haveCode') }));
    await signIn(user);
    expect(await screen.findByRole('heading', { level: 1, name: t('code.title') })).toBeTruthy();
    await waitFor(() => expect(appPath()).toBe('/invitatie'));
  });
});
