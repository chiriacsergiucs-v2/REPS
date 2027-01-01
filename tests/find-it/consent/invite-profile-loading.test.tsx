// SCR-040 Invite a client, audit batches B037 (P1-55) and B011 (P3-07, display name): while the profile loads the form
// sends nothing and its button is aria-disabled; an unconfirmed name save is retried with the same operation id.
import { act, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';
import { t } from '@reps/i18n';
import type { Profile } from '../../../apps/web/src/domains/identity/index.ts';
import type { OperationId } from '@reps/shared/ids';
import { err, ok } from '@reps/shared/result';
import type { Instant } from '@reps/shared/time';
import { fakeConsent } from '../fakes/consent.ts';
import { fakeIdentity } from '../fakes/identity.ts';
import { CLIENT, renderApp, WIDTHS } from '../setup.tsx';
import { resetStrength } from '../strength/strength-render.tsx';
import '../modules/consent.ts';

afterEach(resetStrength);

const PROFILE: Profile = {
  id: CLIENT.id,
  email: CLIENT.email,
  displayName: null,
  createdAt: '2026-12-01T00:00:00.000Z' as Instant,
};

describe.each(WIDTHS)('SCR-040 at %i px', (width) => {
  test('a submit before the profile answers creates no invitation; the button is aria-disabled', async () => {
    const consent = fakeConsent();
    const identity = fakeIdentity();
    let answer!: () => void;
    const held = new Promise<void>((resolve) => (answer = resolve));
    identity.getMyProfile = async () => {
      await held;
      return ok(PROFILE);
    };
    const { user } = renderApp({ route: '/conexiuni/invita', width, account: CLIENT, data: { consent, identity } });
    const create = await screen.findByRole('button', { name: t('invite.create') });
    expect(create.getAttribute('aria-disabled')).toBe('true');
    await user.type(screen.getByLabelText(t('invite.label')), 'Ana – luni/joi{Enter}');
    await user.click(create);
    expect(consent.calls).toEqual([]);

    await act(async () => answer());
    expect(await screen.findByLabelText(t('invite.displayName'))).toBeTruthy();
    expect(create.getAttribute('aria-disabled')).toBeNull();
    expect(consent.calls).toEqual([]);
  });

  test('an unconfirmed name save is sent again with the same operation id, then the invitation is created', async () => {
    const consent = fakeConsent();
    const identity = fakeIdentity();
    identity.getMyProfile = async () => ok(PROFILE);
    const sent: OperationId[] = [];
    identity.updateDisplayName = async (input, options) => {
      sent.push(options.operationId);
      return sent.length === 1 ? err({ kind: 'unconfirmed' }) : ok({ ...PROFILE, displayName: input.displayName });
    };
    const { user } = renderApp({ route: '/conexiuni/invita', width, account: CLIENT, data: { consent, identity } });
    await user.type(await screen.findByLabelText(t('invite.displayName')), 'Alex');
    await user.type(screen.getByLabelText(t('invite.label')), 'Ana – luni/joi');
    await user.click(screen.getByRole('button', { name: t('invite.create') }));
    expect(await screen.findByText(t('error.generic'))).toBeTruthy();
    expect(consent.calls).toEqual([]);

    await user.click(screen.getByRole('button', { name: t('invite.create') }));
    await waitFor(() => expect(consent.calls.map((c) => c.name)).toEqual(['createInvitation']));
    expect(sent).toHaveLength(2);
    expect(sent[1]).toBe(sent[0]);
  });

  test('a failed profile read says so, keeps the form closed to a send, and retry reads it again', async () => {
    const consent = fakeConsent();
    const identity = fakeIdentity();
    let fail = true;
    identity.getMyProfile = async () => (fail ? err({ kind: 'unconfirmed' }) : ok(PROFILE));
    const { user } = renderApp({ route: '/conexiuni/invita', width, account: CLIENT, data: { consent, identity } });
    const retry = await screen.findByRole('button', { name: t('action.retry') });
    const create = screen.getByRole('button', { name: t('invite.create') });
    expect(create.getAttribute('aria-disabled')).toBe('true');

    fail = false;
    await user.click(retry);
    expect(await screen.findByLabelText(t('invite.displayName'))).toBeTruthy();
    expect(screen.queryByRole('button', { name: t('action.retry') })).toBeNull();
    expect(consent.calls).toEqual([]);
  });
});
