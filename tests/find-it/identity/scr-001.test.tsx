// SCR-001 Sign in (screens.md; ui-tests.md §3): UIAC-SCR001-01..05 at 390 and 1280 px, with the in-memory identity
// `data/` fake (M-backend). The sign-in against the real auth API and mail catcher is tests/integration/sign-in.test.ts
// (T-001, T-005). Screens SCR-010 (/jurnal) and SCR-031 (/invitatie) belong to later packages, so after sign-in these
// tests check the route the app opened.
import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, test } from 'vitest';
import { href } from '../../../apps/web/src/app/router.tsx';
import { t } from '@reps/i18n';
import { fakeIdentity, GOOD_CODE } from '../fakes/identity.ts';
import { CLIENT, expectHeadingOutline, renderApp, WIDTHS } from '../setup.tsx';
import '../modules/identity.ts';
import '../modules/coaching.ts';
import '../modules/consent.ts';
import '../modules/home.ts';

const EMAIL = 'nou@example.test';
const appPath = () => `${window.location.pathname}${window.location.search}`;

async function requestCode(user: ReturnType<typeof renderApp>['user'], email = EMAIL) {
  await user.type(screen.getByLabelText(t('auth.email.label')), email);
  await user.click(screen.getByRole('button', { name: t('auth.sendCode') }));
  await screen.findByText(t('auth.codeSent', { email }));
}

async function signIn(user: ReturnType<typeof renderApp>['user'], code = GOOD_CODE, email = EMAIL) {
  await requestCode(user, email);
  await user.type(screen.getByLabelText(t('auth.code.label')), code);
  await user.click(screen.getByRole('button', { name: t('auth.verify') }));
}

describe.each(WIDTHS)('SCR-001 at %i px', (width) => {
  test('UIAC-SCR001-01 a signed-out visitor opening the app finds the title and the email field, and no navigation', async () => {
    renderApp({ route: '/', width });
    expect(await screen.findByRole('heading', { level: 1, name: t('auth.title') })).toBeTruthy();
    expect(screen.getByRole('textbox', { name: t('auth.email.label') })).toBeTruthy();
    expect(screen.getByRole('form', { name: t('auth.title') })).toBeTruthy();
    expect(screen.queryByRole('navigation')).toBeNull();
    expect(appPath()).toBe('/autentificare');
    expectHeadingOutline();
  });

  test('UIAC-SCR001-02 a wrong code announces "Codul nu este corect sau a expirat. Verifică-l sau cere alt cod." without saying whether the email exists', async () => {
    const { user } = renderApp({ route: '/autentificare', width });
    await signIn(user, '111111');
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toBe(t('auth.failed'));
    expect(alert.textContent).not.toMatch(/exist|cont nou|necunoscut|înregistrat/i);
    expect(screen.getByRole('textbox', { name: t('auth.code.label') })).toBeTruthy();
  });

  test('UIAC-SCR001-02 an unknown address and a wrong code show the same message (F-001 E1, T-005 on screen)', async () => {
    const { user } = renderApp({ route: '/autentificare', width });
    await signIn(user, '000000', 'altcineva@example.test');
    expect((await screen.findByRole('alert')).textContent).toBe(t('auth.failed'));
  });

  test('UIAC-SCR001-03 next=https://evil.example/ is ignored: sign-in opens /jurnal', async () => {
    const { user } = renderApp({ route: `/autentificare?next=${encodeURIComponent('https://evil.example/')}`, width });
    await signIn(user);
    await waitFor(() => expect(appPath()).toBe('/jurnal'));
  });

  test('UIAC-SCR001-03 a protocol-relative next is ignored too', async () => {
    const { user } = renderApp({ route: `/autentificare?next=${encodeURIComponent('//evil.example/x')}`, width });
    await signIn(user);
    await waitFor(() => expect(appPath()).toBe('/jurnal'));
  });

  test('UIAC-SCR001-04 a new account lands on /jurnal with no questionnaire, profile or goal step', async () => {
    const { user } = renderApp({ route: '/autentificare', width });
    await signIn(user);
    await waitFor(() => expect(appPath()).toBe('/jurnal'));
    expect(screen.queryAllByRole('textbox')).toEqual([]);
    expect(screen.queryByRole('form')).toBeNull();
    expect(screen.getByRole('navigation')).toBeTruthy();
  });

  test('UIAC-SCR001-05 "Am un cod de invitație" is found and, after sign-in, the invitation route opens (AC-F001-04)', async () => {
    const { user } = renderApp({ route: '/autentificare', width });
    await user.click(screen.getByRole('link', { name: t('conn.haveCode') }));
    expect(appPath()).toBe(`/autentificare?next=${encodeURIComponent('/invitatie')}`);
    expect(screen.getByText(t('auth.invitationContext'))).toBeTruthy();
    await signIn(user);
    await waitFor(() => expect(appPath()).toBe('/invitatie'));
  });

  test('SCR-001 step code: focus moves to the code field, which asks for a numeric one-time code', async () => {
    const { user } = renderApp({ route: '/autentificare', width });
    await requestCode(user);
    const code = screen.getByLabelText(t('auth.code.label'));
    expect(document.activeElement).toBe(code);
    expect(code.getAttribute('inputmode')).toBe('numeric');
    expect(code.getAttribute('autocomplete')).toBe('one-time-code');
  });

  test('SCR-001 "Schimbă adresa" returns to the email step with the address kept; "Trimite alt cod" asks again', async () => {
    const identity = fakeIdentity();
    const { user } = renderApp({ route: '/autentificare', width, data: { identity } });
    await requestCode(user);
    await user.click(screen.getByRole('button', { name: t('auth.resend') }));
    expect(identity.calls.filter((c) => c === 'requestSignInCode')).toHaveLength(2);
    await user.click(screen.getByRole('button', { name: t('auth.changeEmail') }));
    expect((screen.getByLabelText(t('auth.email.label')) as HTMLInputElement).value).toBe(EMAIL);
  });

  test('SCR-001 an invalid address is refused locally with a linked, announced error and nothing is sent', async () => {
    const identity = fakeIdentity();
    const { user } = renderApp({ route: '/autentificare', width, data: { identity } });
    await user.type(screen.getByLabelText(t('auth.email.label')), 'ana@');
    await user.click(screen.getByRole('button', { name: t('auth.sendCode') }));
    const field = screen.getByLabelText(t('auth.email.label'));
    expect(field.getAttribute('aria-invalid')).toBe('true');
    expect(within(screen.getByRole('alert')).getByText(t('auth.email.invalid'))).toBeTruthy();
    expect(identity.calls).not.toContain('requestSignInCode');
  });

  test('SCR-001 offline: "Trimite codul" shows the no-connection message (RV3-028)', async () => {
    const { user } = renderApp({ route: '/autentificare', width, data: { identity: fakeIdentity({ offline: true }) } });
    await user.type(screen.getByLabelText(t('auth.email.label')), EMAIL);
    await user.click(screen.getByRole('button', { name: t('auth.sendCode') }));
    expect((await screen.findByRole('alert')).textContent).toBe(t('error.offlineAction'));
  });

  test('SCR-001 too many attempts shows "Prea multe încercări. Încearcă mai târziu."', async () => {
    const { user } = renderApp({
      route: '/autentificare',
      width,
      data: { identity: fakeIdentity({ rateLimited: true }) },
    });
    await user.type(screen.getByLabelText(t('auth.email.label')), EMAIL);
    await user.click(screen.getByRole('button', { name: t('auth.sendCode') }));
    expect((await screen.findByRole('alert')).textContent).toBe(t('auth.tooMany'));
  });

  test('SCR-001 a signed-in visit to /autentificare opens the journal (RT-02 is signed-out only)', async () => {
    renderApp({ route: '/autentificare', width, account: CLIENT });
    await waitFor(() => expect(appPath()).toBe('/jurnal'));
  });

  test('SCR-001 expired session: the banner says so and sign-in returns to the page (navigation.md §10)', async () => {
    const identity = fakeIdentity({
      stored: { accountId: CLIENT.id, email: CLIENT.email, expiresAt: '2027-01-07T10:00:00.000Z' as never },
    });
    renderApp({ route: '/cont', width, account: CLIENT, data: { identity } });
    expect(await screen.findByRole('heading', { level: 1, name: t('account.title') })).toBeTruthy();
    identity.expire();
    expect(await screen.findByRole('heading', { level: 1, name: t('auth.title') })).toBeTruthy();
    expect(screen.getByText(t('auth.expired'))).toBeTruthy();
    expect(appPath()).toBe(`/autentificare?next=${encodeURIComponent('/cont')}`);
  });
});

// T-296 (WP-083, LEG-04): the privacy notice is reachable before an account exists.
describe.each(WIDTHS)('SCR-001 privacy notice link at %i px', (width) => {
  test('T-296 UIAC-SCR001-06 the sign-in screen links to the notice, which opens signed out', async () => {
    const { user } = renderApp({ route: '/autentificare', width });
    const link = await screen.findByRole('link', { name: t('legal.privacyLink') });
    expect(link.getAttribute('href')).toBe(href('/confidentialitate'));
    await user.click(link);
    expect(await screen.findByRole('heading', { level: 1, name: t('legal.privacy.title') })).toBeTruthy();
    expect(appPath()).toBe('/confidentialitate');
    // Signed out there is no app navigation; the notice has its own list of contents.
    expect(screen.queryByRole('navigation', { name: t('nav.primary') })).toBeNull();
  });
});
