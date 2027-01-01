// T-245, "Update required" half (D-450, C-PL-05): a build older than `platform_min_client_version()` shows "Actualizare
// necesară" in place of the screens and sends no command (nothing is resent); a supported build is not interrupted; a
// check that could not be made does not block. The check runs after sign-in, at a relaunch that restores the session
// and after a new sign-in. The server side (signed-in only, never anon) is supabase/tests/api_surface.sql.
import { screen, waitFor } from '@testing-library/react';
import { describe, expect, test, vi } from 'vitest';
import { t } from '@reps/i18n';
import { err, ok } from '@reps/shared/result';
import type { Instant } from '@reps/shared/time';
import { fakeIdentity, GOOD_CODE } from '../fakes/identity.ts';
import { CLIENT, renderApp, WIDTHS } from '../setup.tsx';
import '../modules/identity.ts';
import '../modules/home.ts';

const stored = { accountId: CLIENT.id, email: CLIENT.email, expiresAt: '2027-01-07T10:00:00.000Z' as Instant };

describe.each(WIDTHS)('T-245 Update required at %i px', (width) => {
  test('an unsupported build at relaunch shows "Actualizare necesară", no screen and no resent command', async () => {
    const resendPending = vi.fn(async () => undefined);
    const checkClientVersion = vi.fn(async () => ok({ supported: false }));
    renderApp({
      route: '/cont',
      width,
      account: 'restore',
      data: { identity: fakeIdentity({ stored }), resendPending, checkClientVersion },
    });
    expect(await screen.findByRole('heading', { level: 1, name: t('update.required.title') })).toBeTruthy();
    expect(screen.getByRole('button', { name: t('update.reload') })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: t('account.title') })).toBeNull();
    expect(checkClientVersion).toHaveBeenCalledTimes(1);
    expect(resendPending).not.toHaveBeenCalled();
  });

  test('a supported build is not interrupted and pending commands are resent', async () => {
    const resendPending = vi.fn(async () => undefined);
    renderApp({
      route: '/cont',
      width,
      account: 'restore',
      data: {
        identity: fakeIdentity({ stored }),
        resendPending,
        checkClientVersion: async () => ok({ supported: true }),
      },
    });
    expect(await screen.findByRole('heading', { level: 1, name: t('account.title') })).toBeTruthy();
    await waitFor(() => expect(resendPending).toHaveBeenCalledWith(CLIENT.id));
    expect(screen.queryByText(t('update.required.title'))).toBeNull();
  });

  test('a check that could not be made (offline) does not block the app', async () => {
    renderApp({
      route: '/cont',
      width,
      account: 'restore',
      data: { identity: fakeIdentity({ stored }), checkClientVersion: async () => err({ kind: 'offline' }) },
    });
    expect(await screen.findByRole('heading', { level: 1, name: t('account.title') })).toBeTruthy();
    expect(screen.queryByText(t('update.required.title'))).toBeNull();
  });

  test('after a new sign-in the check runs and an unsupported build shows "Actualizare necesară"', async () => {
    const checkClientVersion = vi.fn(async () => ok({ supported: false }));
    const { user } = renderApp({ route: '/', width, data: { identity: fakeIdentity(), checkClientVersion } });
    await user.type(await screen.findByLabelText(t('auth.email.label')), 'nou@example.test');
    await user.click(screen.getByRole('button', { name: t('auth.sendCode') }));
    await user.type(await screen.findByLabelText(t('auth.code.label')), GOOD_CODE);
    await user.click(screen.getByRole('button', { name: t('auth.verify') }));
    const heading = await screen.findByRole('heading', { level: 1, name: t('update.required.title') });
    await waitFor(() => expect(document.activeElement).toBe(heading));
    expect(document.title).toContain(t('update.required.title'));
    expect(checkClientVersion).toHaveBeenCalledTimes(1);
  });
});
