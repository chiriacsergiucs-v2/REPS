// SCR-057 Health consent (screens.md; ui-tests.md §3; WP-065, ADR-028, D-494): T-291 at 390 and 1280 px.
// UIAC-SCR057-01: before the first journal use the consent step opens; UIAC-SCR057-02: "Sunt de acord" gives consent
// and opens the journal route that led there; UIAC-SCR057-03: offline nothing is given and the step says so; "Nu acum"
// opens the account; a non-journal route (connections) is not gated.
import { screen, waitFor } from '@testing-library/react';
import { describe, expect, test } from 'vitest';
import { t } from '@reps/i18n';
import { fakeIdentity } from '../fakes/identity.ts';
import { CLIENT, expectHeadingOutline, renderApp, WIDTHS } from '../setup.tsx';
import '../modules/identity.ts';
import '../modules/coaching.ts';
import '../modules/consent.ts';
import '../modules/food.ts';
import '../modules/home.ts';

const appPath = () => `${window.location.pathname}${window.location.search}`;

describe.each(WIDTHS)('SCR-057 at %i px', (width) => {
  test('UIAC-SCR057-01 with no consent, opening food shows the consent step and its texts', async () => {
    renderApp({ route: '/mancare', width, account: CLIENT, data: { identity: fakeIdentity({ consent: 'none' }) } });
    expect(await screen.findByRole('heading', { level: 1, name: t('consent.title') })).toBeTruthy();
    expect(screen.getByText(t('consent.purpose'))).toBeTruthy();
    expect(screen.getByText(t('consent.withdraw'))).toBeTruthy();
    // The approved wording with the D-491 placeholder (D-502).
    expect(
      screen.getByText('Operator: REPS (denumire provizorie). Datele firmei vor fi afișate înainte de lansare.'),
    ).toBeTruthy();
    expect(appPath()).toContain('/cont/acord?next=');
    expectHeadingOutline();
  });

  test('UIAC-SCR057-02 "Sunt de acord" stores one consent and opens the food day', async () => {
    const identity = fakeIdentity({ consent: 'none' });
    const { user } = renderApp({ route: '/mancare', width, account: CLIENT, data: { identity } });
    await user.click(await screen.findByRole('button', { name: t('consent.agree') }));
    expect(await screen.findByRole('heading', { level: 1, name: t('food.day.title') })).toBeTruthy();
    expect(identity.consents.filter((c) => c.withdrawnAt === null)).toHaveLength(1);
    expect(identity.calls).toContain('giveHealthConsent');
  });

  test('a next that points at the consent step itself opens the journal instead', async () => {
    const identity = fakeIdentity({ consent: 'none' });
    const { user } = renderApp({
      route: '/cont/acord?next=%2Fcont%2Facord',
      width,
      account: CLIENT,
      data: { identity },
    });
    await user.click(await screen.findByRole('button', { name: t('consent.agree') }));
    await waitFor(() => expect(appPath()).toMatch(/\/jurnal$/));
  });

  test('UIAC-SCR057-03 offline, "Sunt de acord" stores nothing and says why; "Nu acum" opens the account', async () => {
    const online = fakeIdentity({ consent: 'none' });
    const offline = fakeIdentity({ consent: 'none', offline: true });
    // The record read answers first (no consent), then the device goes offline before the press.
    online.giveHealthConsent = offline.giveHealthConsent;
    const { user } = renderApp({ route: '/mancare', width, account: CLIENT, data: { identity: online } });
    await user.click(await screen.findByRole('button', { name: t('consent.agree') }));
    expect((await screen.findByRole('alert')).textContent).toBe(t('consent.offline'));
    expect(online.consents).toHaveLength(0);
    await user.click(screen.getByRole('button', { name: t('consent.notNow') }));
    expect(await screen.findByRole('heading', { level: 1, name: t('account.title') })).toBeTruthy();
  });

  test('an unanswered consent reads "Neconfirmat încă" and stays on the step', async () => {
    const identity = fakeIdentity({ consent: 'none' });
    identity.giveHealthConsent = async () => ({ ok: false, error: { kind: 'unconfirmed' } });
    const { user } = renderApp({ route: '/mancare', width, account: CLIENT, data: { identity } });
    await user.click(await screen.findByRole('button', { name: t('consent.agree') }));
    expect((await screen.findByRole('alert')).textContent).toBe(t('state.unconfirmed'));
    expect(screen.getByRole('heading', { level: 1, name: t('consent.title') })).toBeTruthy();
  });

  test('a non-journal route is not gated: connections open without consent', async () => {
    renderApp({ route: '/conexiuni', width, account: CLIENT, data: { identity: fakeIdentity({ consent: 'none' }) } });
    expect(await screen.findByRole('heading', { level: 1, name: t('conn.title') })).toBeTruthy();
    await waitFor(() => expect(appPath()).toBe('/conexiuni'));
  });
});
