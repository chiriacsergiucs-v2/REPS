// SCR-040 Invite a client (screens.md; ui-tests.md §3): UIAC-SCR040-01..03 at 390 and 1280 px. The created link is
// `<origin><base>/invitatie#<token>` (T-225, D-410) and the code is shown once in two groups of five (D-441).
import { screen, waitFor } from '@testing-library/react';
import { describe, expect, test } from 'vitest';
import { href } from '../../../apps/web/src/app/router.tsx';
import { t } from '@reps/i18n';
import type { Profile } from '../../../apps/web/src/domains/identity/index.ts';
import { ok } from '@reps/shared/result';
import type { Instant } from '@reps/shared/time';
import { fakeConsent } from '../fakes/consent.ts';
import { fakeIdentity } from '../fakes/identity.ts';
import { CLIENT, expectHeadingOutline, renderApp, WIDTHS } from '../setup.tsx';
import '../modules/consent.ts';

function identityWithName(displayName: string | null) {
  const identity = fakeIdentity();
  const profile: Profile = {
    id: CLIENT.id,
    email: CLIENT.email,
    displayName,
    createdAt: '2026-12-01T00:00:00.000Z' as Instant,
  };
  identity.getMyProfile = async () => ok(profile);
  return identity;
}

describe.each(WIDTHS)('SCR-040 at %i px', (width) => {
  test('UIAC-SCR040-01 an empty label shows "Scrie o etichetă." and sends nothing', async () => {
    const consent = fakeConsent();
    const { user } = renderApp({
      route: '/conexiuni/invita',
      width,
      account: CLIENT,
      data: { consent, identity: identityWithName('Alex') },
    });
    await user.click(screen.getByRole('button', { name: t('invite.create') }));
    expect(await screen.findByText(t('invite.labelRequired'))).toBeTruthy();
    expect(consent.calls).toEqual([]);
    expectHeadingOutline();
  });

  test('UIAC-SCR040-02 with a display name, "Numele tău, așa cum îl vede clientul" is absent; without one it is asked', async () => {
    const first = renderApp({
      route: '/conexiuni/invita',
      width,
      account: CLIENT,
      data: { identity: identityWithName('Alex') },
    });
    await screen.findByLabelText(t('invite.label'));
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(screen.queryByLabelText(t('invite.displayName'))).toBeNull();
    first.unmount();
    renderApp({ route: '/conexiuni/invita', width, account: CLIENT, data: { identity: identityWithName(null) } });
    expect(await screen.findByLabelText(t('invite.displayName'))).toBeTruthy();
  });

  test('UIAC-SCR040-03 T-225 a created invitation shows the fragment link and the code; the link wraps inside its field', async () => {
    const consent = fakeConsent();
    const { user } = renderApp({
      route: '/conexiuni/invita',
      width,
      account: CLIENT,
      data: { consent, identity: identityWithName('Alex') },
    });
    await user.type(screen.getByLabelText(t('invite.label')), 'Ana – luni/joi');
    await user.click(screen.getByRole('button', { name: t('invite.create') }));
    const link = (await screen.findByLabelText(t('invite.link'))) as HTMLTextAreaElement;
    const issued = consent.invitations[0];
    expect(link.value).toBe(`${window.location.origin}${href('/invitatie')}#${issued?.token}`);
    expect(link.value).not.toMatch(/[?&]/);
    expect(link.readOnly).toBe(true);
    // The pressed button left with the form: the link takes focus, not the heading above it.
    await waitFor(() => expect(document.activeElement).toBe(link));
    const code = screen.getByLabelText(t('invite.code')) as HTMLInputElement;
    expect(code.value).toBe(`${issued?.code.slice(0, 5)}-${issued?.code.slice(5)}`);
    expect(screen.getByText(t('invite.sendHint'))).toBeTruthy();
    // 390 px: the link is a wrapping text area, never a one-line field that widens the page (B5 checks the layout).
    expect(link.tagName).toBe('TEXTAREA');
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(width);
  });
});
