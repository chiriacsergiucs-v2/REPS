// Audit catch-up (P2-02, P2-03, P3-09, P1-36, P1-38, P1-25, P5-15): what the shell does when the session ends or
// changes, when a read fails once, and while the session restore is slow.
import { act, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, test, vi } from 'vitest';
import { t } from '@reps/i18n';
import { foodReferenceReads } from '@reps/domain-food';
import { err, ok } from '@reps/shared/result';
import type { Instant } from '@reps/shared/time';
import { trainingPlaceKey } from '../../../apps/web/src/platform/device-preferences.ts';
import type { Session } from '../../../apps/web/src/domains/identity/index.ts';
import { appPath, signIn } from '../consent/helpers.ts';
import { ALEX, connection, fakeConsent } from '../fakes/consent.ts';
import { fakeIdentity } from '../fakes/identity.ts';
import { fakeTransfer } from '../fakes/transfer.ts';
import { CLIENT, renderApp } from '../setup.tsx';
import '../modules/all.ts';

const stored: Session = { accountId: CLIENT.id, email: CLIENT.email, expiresAt: '2027-01-07T10:00:00.000Z' as Instant };
const HELD = 'reps.invitation';
const NOTE = 'reps.invitation.accepted';

const signedInIdentity = () => fakeIdentity({ stored, accounts: { [CLIENT.email]: CLIENT.id } });
const holdBoth = () => {
  window.sessionStorage.setItem(HELD, JSON.stringify({ code: 'ABCDE-FGHIJ' }));
  window.sessionStorage.setItem(NOTE, '{}');
};
const accountTitle = () => screen.findByRole('heading', { level: 1, name: t('account.title') });

describe('a session that ends or changes', () => {
  test('P2-03 a session that ends without sign-out clears the held invitation and the connected note', async () => {
    const identity = signedInIdentity();
    renderApp({ route: '/cont', account: CLIENT, data: { identity } });
    await accountTitle();
    holdBoth();
    act(() => identity.expire());
    await waitFor(() => expect(window.sessionStorage.getItem(HELD)).toBeNull());
    expect(window.sessionStorage.getItem(NOTE)).toBeNull();
  });

  test('P2-03 a secret held while signed out stays through sign-in', async () => {
    const { user } = renderApp({ route: '/autentificare', data: { identity: fakeIdentity() } });
    window.sessionStorage.setItem(HELD, JSON.stringify({ code: 'ABCDE-FGHIJ' }));
    await signIn(user);
    await waitFor(() => expect(appPath()).not.toContain('autentificare'));
    expect(window.sessionStorage.getItem(HELD)).not.toBeNull();
  });

  test('P3-09 signing in again after expiry purges other import records and resends once', async () => {
    const identity = signedInIdentity();
    const transfer = fakeTransfer();
    const resendPending = vi.fn(async () => undefined);
    const checkClientVersion = vi.fn(async () => ok({ supported: true }));
    const { user } = renderApp({
      route: '/cont',
      account: CLIENT,
      data: { identity, transfer, resendPending, checkClientVersion },
    });
    await accountTitle();
    act(() => identity.expire());
    await signIn(user, CLIENT.email);
    await waitFor(() => expect(resendPending).toHaveBeenCalledWith(CLIENT.id));
    expect(resendPending).toHaveBeenCalledTimes(1);
    expect(transfer.purgeCalls).toEqual([CLIENT.id]);
  });

  test('P3-09 an unsupported build resends nothing after sign-in', async () => {
    const identity = signedInIdentity();
    const resendPending = vi.fn(async () => undefined);
    const checkClientVersion = vi.fn(async () => ok({ supported: false }));
    const { user } = renderApp({ route: '/autentificare', data: { identity, resendPending, checkClientVersion } });
    await signIn(user, CLIENT.email);
    expect(await screen.findByRole('heading', { level: 1, name: t('update.required.title') })).toBeTruthy();
    expect(resendPending).not.toHaveBeenCalled();
  });

  test('P2-02 another account signed in from another tab is adopted: purge and resend for it alone', async () => {
    const identity = signedInIdentity();
    let notify: (session: Session | null) => void = () => undefined;
    const watch = identity.watchSession.bind(identity);
    identity.watchSession = (listener) => {
      notify = listener;
      return watch(listener);
    };
    const transfer = fakeTransfer();
    const resendPending = vi.fn(async () => undefined);
    renderApp({ route: '/cont', account: CLIENT, data: { identity, transfer, resendPending } });
    await accountTitle();
    holdBoth();
    const other: Session = { ...stored, accountId: ALEX.id, email: ALEX.email };
    identity.session = other;
    act(() => notify(other));
    await waitFor(() => expect(resendPending).toHaveBeenCalledWith(ALEX.id));
    expect(resendPending).toHaveBeenCalledTimes(1);
    expect(transfer.purgeCalls).toEqual([ALEX.id]);
    // The first account was dropped before the second one was adopted.
    expect(window.sessionStorage.getItem(NOTE)).toBeNull();
    expect(screen.queryByText(t('auth.expired'))).toBeNull();
  });

  test('sign-out removes the age and sex kept for the account (Task 933)', async () => {
    const forget = vi.spyOn(foodReferenceReads, 'forgetProfile');
    const identity = fakeIdentity();
    const { user } = renderApp({ route: '/cont', account: CLIENT, data: { identity } });
    await user.click(await screen.findByRole('button', { name: t('account.signOut') }));
    await waitFor(() => expect(forget).toHaveBeenCalledWith(CLIENT.id));
  });

  test('sign-out clears the training place kept for the account', async () => {
    const identity = signedInIdentity();
    const { user } = renderApp({ route: '/cont', account: CLIENT, data: { identity } });
    window.localStorage.setItem(trainingPlaceKey(CLIENT.id), 'place');
    await user.click(await screen.findByRole('button', { name: t('account.signOut') }));
    await waitFor(() => expect(identity.calls).toContain('signOut'));
    await waitFor(() => expect(window.localStorage.getItem(trainingPlaceKey(CLIENT.id))).toBeNull());
  });
});

describe('reads that fail once or are slow', () => {
  test('P1-38 a failed consent read offers a retry that reads it again', async () => {
    const identity = signedInIdentity();
    const read = identity.getHealthConsents.bind(identity);
    let failures = 1;
    identity.getHealthConsents = async () => (failures-- > 0 ? err({ kind: 'offline' }) : read());
    const { user } = renderApp({ route: '/cont', account: CLIENT, data: { identity } });
    expect(await screen.findByText(t('account.consent.loadFailed'))).toBeTruthy();
    await user.click(screen.getByRole('button', { name: t('action.retry') }));
    expect(await screen.findByRole('button', { name: t('account.consent.withdraw') })).toBeTruthy();
    expect(screen.queryByText(t('account.consent.loadFailed'))).toBeNull();
  });

  test('P5-75 a slow session restore shows nothing at first, then announces the loading state', async () => {
    const identity = fakeIdentity();
    let finish: () => void = () => undefined;
    identity.restoreSession = () => new Promise((resolve) => (finish = () => resolve(ok(null))));
    renderApp({ route: '/cont', account: 'restore', data: { identity } });
    expect(screen.queryByText(t('state.loading'))).toBeNull();
    expect(await screen.findByText(t('state.loading'), {}, { timeout: 2000 })).toBeTruthy();
    await act(async () => finish());
    expect(await screen.findByRole('heading', { level: 1, name: t('auth.title') })).toBeTruthy();
  });

  test('P1-36 a revoke the server answered stays "not shared" when the refetch fails', async () => {
    const consent = fakeConsent({ me: CLIENT.id });
    const pair = connection(CLIENT.id);
    consent.connections.push(pair);
    const { user } = renderApp({
      route: `/conexiuni/antrenor/${pair.relationshipId}`,
      account: CLIENT,
      data: { consent },
    });
    const revoke = await screen.findByRole('button', { name: t('sharing.revoke') });
    consent.getConnection = async () => err({ kind: 'offline' });
    await user.click(revoke);
    await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: t('sharing.revoke') }));
    const group = screen.getByRole('group', { name: t('sharing.workouts') });
    await waitFor(() => expect(within(group).getByRole('button', { name: t('sharing.share') })).toBeTruthy());
    expect(within(group).getByText(t('sharing.notShared'))).toBeTruthy();
    expect(within(group).queryByText(t('sharing.shared'))).toBeNull();
  });

  test('P1-25, P5-15 a failed connection read shows an error with retry; the denied screen keeps one h1', async () => {
    const consent = fakeConsent({ me: CLIENT.id });
    const read = consent.getConnection.bind(consent);
    let failures = 1;
    consent.getConnection = async (input) => (failures-- > 0 ? err({ kind: 'offline' }) : read(input));
    const { user } = renderApp({
      route: '/conexiuni/client/7e000000-0000-4000-8000-0000000000aa',
      account: CLIENT,
      data: { consent },
    });
    const retry = await screen.findByRole('button', { name: t('action.retry') });
    expect(screen.getAllByRole('heading', { level: 1, name: t('conn.title') })).toHaveLength(1);
    await user.click(retry);
    expect(await screen.findByText(t('error.denied'))).toBeTruthy();
    expect(screen.getAllByRole('heading', { level: 1, name: t('conn.title') })).toHaveLength(1);
  });
});
