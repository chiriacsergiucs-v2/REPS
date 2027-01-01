// ADR-007 R-04 (C-ID-21): a sign-in link of another account than the one on this device asks before anything changes.
// "Anulează" keeps the account; "Schimbă contul" signs it out and signs in to the link's account; a failed sign-in is
// said on SCR-001; offline nothing changes. In-memory identity `data/` fake.
import { screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { t } from '@reps/i18n';
import { err, ok } from '@reps/shared/result';
import type { AccountId } from '@reps/shared/ids';
import type { Instant } from '@reps/shared/time';
import type { Session, SignInLinkData } from '../../../apps/web/src/domains/identity/index.ts';
import { fakeIdentity } from '../fakes/identity.ts';
import { CLIENT, renderApp, WIDTHS } from '../setup.tsx';
import '../modules/identity.ts';
import '../modules/home.ts';

const stored: Session = {
  accountId: CLIENT.id,
  email: CLIENT.email,
  expiresAt: '2026-12-08T11:00:00.000Z' as Instant,
};
const other: Session = {
  ...stored,
  accountId: '0b6a1e1c-6d1f-4b8e-9a51-3f3c1a2b4c5e' as AccountId,
  email: 'dan@example.test',
};

function setup(width: (typeof WIDTHS)[number], accepts = true) {
  const identity = fakeIdentity({ stored });
  let waiting: { email: string } | null = { email: other.email };
  const link = {
    waiting: vi.fn(() => waiting),
    accept: vi.fn<SignInLinkData['accept']>(async () => {
      identity.calls.push('accept');
      return accepts ? ok(other) : err({ kind: 'code_invalid_or_expired' });
    }),
    decline: vi.fn(() => {
      waiting = null;
    }),
  };
  const { user } = renderApp({ route: '/cont', width, account: 'restore', data: { identity, signInLink: link } });
  return { identity, link, user };
}

afterEach(() => vi.restoreAllMocks());

describe.each(WIDTHS)('ADR-007 R-04 at %i px', (width) => {
  test('"Anulează" keeps the current account and forgets the link', async () => {
    const { identity, link, user } = setup(width);
    const dialog = await screen.findByRole('alertdialog', { name: t('auth.link.title') }, { timeout: 5000 });
    expect(within(dialog).getByText(t('auth.link.body', { email: other.email, current: CLIENT.email }))).toBeTruthy();
    await user.click(within(dialog).getByRole('button', { name: t('action.cancel') }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect(link.decline).toHaveBeenCalledTimes(1);
    expect(link.accept).not.toHaveBeenCalled();
    expect(identity.calls).not.toContain('signOut');
    expect(screen.getByRole('heading', { level: 1, name: t('account.title') })).toBeTruthy();
  });

  test('"Schimbă contul" signs the current account out, then signs in to the other', async () => {
    const { identity, user } = setup(width);
    const dialog = await screen.findByRole('alertdialog', { name: t('auth.link.title') }, { timeout: 5000 });
    await user.click(within(dialog).getByRole('button', { name: t('auth.link.switch') }));
    await waitFor(() => expect(identity.calls).toContain('accept'));
    expect(identity.calls.indexOf('signOut')).toBeGreaterThan(-1);
    expect(identity.calls.indexOf('signOut')).toBeLessThan(identity.calls.indexOf('accept'));
    expect(await screen.findByRole('link', { name: t('nav.account') }, { timeout: 5000 })).toBeTruthy();
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(screen.queryByRole('heading', { name: t('auth.title') })).toBeNull();
  });

  test('a link that can no longer sign in leaves the app signed out and says so', async () => {
    const { user } = setup(width, false);
    const dialog = await screen.findByRole('alertdialog', { name: t('auth.link.title') }, { timeout: 5000 });
    await user.click(within(dialog).getByRole('button', { name: t('auth.link.switch') }));
    expect(await screen.findByRole('heading', { level: 1, name: t('auth.title') }, { timeout: 5000 })).toBeTruthy();
    expect(await screen.findByText(t('auth.link.failed'), undefined, { timeout: 5000 })).toBeTruthy();
  });

  test('offline the dialog says it needs a connection and changes nothing', async () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    const { identity, link, user } = setup(width);
    const dialog = await screen.findByRole('alertdialog', { name: t('auth.link.title') }, { timeout: 5000 });
    expect(within(dialog).getByText(t('error.offlineAction'))).toBeTruthy();
    await user.click(within(dialog).getByRole('button', { name: t('auth.link.switch') }));
    expect(link.accept).not.toHaveBeenCalled();
    expect(identity.calls).not.toContain('signOut');
  });
});

describe.each(WIDTHS)('ADR-050 at %i px: a link this device did not ask for', (width) => {
  const signedOut = () => {
    const identity = fakeIdentity();
    let waiting: { email: string } | null = { email: other.email };
    const link = {
      waiting: vi.fn(() => waiting),
      accept: vi.fn<SignInLinkData['accept']>(async () => ok(other)),
      decline: vi.fn(() => {
        waiting = null;
      }),
    };
    const { user } = renderApp({ route: '/cont', width, account: 'restore', data: { identity, signInLink: link } });
    return { identity, link, user };
  };
  const question = () => screen.findByRole('alertdialog', { name: t('auth.link.openTitle') }, { timeout: 5000 });

  test('shows the account and "Anulează" keeps the app signed out', async () => {
    const { link, user } = signedOut();
    const dialog = await question();
    expect(within(dialog).getByText(t('auth.link.openBody', { email: other.email }))).toBeTruthy();
    await user.click(within(dialog).getByRole('button', { name: t('auth.link.cancel') }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect(link.decline).toHaveBeenCalledTimes(1);
    expect(link.accept).not.toHaveBeenCalled();
    expect(screen.getByRole('heading', { level: 1, name: t('auth.title') })).toBeTruthy();
  });

  test('"Intră în cont" signs in without signing anything out', async () => {
    const { identity, link, user } = signedOut();
    await user.click(within(await question()).getByRole('button', { name: t('auth.verify') }));
    expect(await screen.findByRole('link', { name: t('nav.account') }, { timeout: 5000 })).toBeTruthy();
    expect(link.accept).toHaveBeenCalledTimes(1);
    expect(identity.calls).not.toContain('signOut');
    expect(screen.queryByRole('heading', { name: t('auth.title') })).toBeNull();
  });
});
