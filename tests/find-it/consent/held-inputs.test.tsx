// Rows 26 and 32 (Tasks 776, 785): an already_connected start names the trainer from the preview, and the consent forms
// never resend a held operation id with a changed payload.
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test, vi } from 'vitest';
import { t } from '@reps/i18n';
import { err, ok } from '@reps/shared/result';
import type { Instant } from '@reps/shared/time';
import { InvitationScreen } from '../../../apps/web/src/domains/consent/ui/InvitationScreen.tsx';
import { connection, fakeConsent, invitation, TOKEN } from '../fakes/consent.ts';
import { fakeIdentity } from '../fakes/identity.ts';
import { CLIENT, renderApp, WIDTHS } from '../setup.tsx';
import '../modules/consent.ts';

describe('SCR-032 already_connected start', () => {
  test('reads the preview, names the trainer, links the sharing screen and offers no Accept', async () => {
    const data = fakeConsent({ invitations: [invitation()] });
    data.connections.push(connection(data.me));
    render(
      <InvitationScreen
        data={data}
        accountId={CLIENT.id}
        secret={{ token: TOKEN }}
        initial={{ preview: null, error: { kind: 'already_connected' } }}
        onAccepted={() => undefined}
        onDeclined={() => undefined}
        connectionsHref="/conexiuni"
        sharingHrefFor={async () => '/partajare/1'}
      />,
    );
    expect(await screen.findByRole('heading', { level: 1, name: t('inv.title', { trainer: 'Alex' }) })).toBeTruthy();
    expect(screen.getByRole('alert').textContent).toBe(t('inv.alreadyConnected', { trainer: 'Alex' }));
    const link = await screen.findByRole('link', { name: t('sharing.title', { trainer: 'Alex' }) });
    expect(link.getAttribute('href')).toBe('/partajare/1');
    expect(screen.queryByRole('button', { name: t('inv.accept') })).toBeNull();
    expect(data.calls.map((c) => c.name)).toEqual(['previewInvitation']);
  });
});

describe('SCR-032 sharing link read (Task 885)', () => {
  test('is read once for the trainer, not on every parent render', async () => {
    const data = fakeConsent({ invitations: [invitation()] });
    data.connections.push(connection(data.me));
    const sharingHrefFor = vi.fn(async () => '/partajare/1');
    const secret = { token: TOKEN };
    const initial = { preview: null, error: { kind: 'already_connected' as const } };
    const screenWith = () => (
      <InvitationScreen
        data={data}
        accountId={CLIENT.id}
        secret={secret}
        initial={initial}
        onAccepted={() => undefined}
        onDeclined={() => undefined}
        connectionsHref="/conexiuni"
        sharingHrefFor={sharingHrefFor}
      />
    );
    const view = render(screenWith());
    await screen.findByRole('link', { name: t('sharing.title', { trainer: 'Alex' }) });
    view.rerender(screenWith());
    view.rerender(screenWith());
    expect(sharingHrefFor).toHaveBeenCalledTimes(1);
  });
});

describe.each(WIDTHS)('consent inputs while an operation id is held at %i px', (width) => {
  test('SCR-040: after an unconfirmed create the fields are read-only and the retry sends the same id', async () => {
    const consent = fakeConsent();
    const ids: string[] = [];
    const create = consent.createInvitation.bind(consent);
    consent.createInvitation = (input, opts) => {
      ids.push(opts.operationId);
      return create(input, opts);
    };
    consent.answer.set('createInvitation', err({ kind: 'unconfirmed' }));
    const identity = fakeIdentity();
    identity.getMyProfile = async () =>
      ok({ id: CLIENT.id, email: CLIENT.email, displayName: 'Alex', createdAt: '2026-12-01T00:00:00.000Z' as Instant });
    const { user } = renderApp({ route: '/conexiuni/invita', width, account: CLIENT, data: { consent, identity } });
    const label = await screen.findByLabelText<HTMLInputElement>(t('invite.label'));
    await user.type(label, 'Ana');
    expect(label.readOnly).toBe(false);
    await user.click(screen.getByRole('button', { name: t('invite.create') }));
    expect(await screen.findByRole('alert')).toHaveProperty('textContent', t('state.unconfirmed'));
    expect(label.readOnly).toBe(true);
    await user.type(label, ' alta');
    expect(label.value).toBe('Ana');
    await user.click(screen.getByRole('button', { name: t('action.retry') }));
    await waitFor(() => expect(consent.invitations).toHaveLength(1));
    expect(ids).toHaveLength(2);
    expect(ids[1]).toBe(ids[0]);
  });

  test('SCR-032: a changed share after an unconfirmed accept sends a new operation id', async () => {
    const consent = fakeConsent({ invitations: [invitation()] });
    const sent: { id: string; workouts: boolean }[] = [];
    const accept = consent.acceptInvitation.bind(consent);
    consent.acceptInvitation = (input, opts) => {
      sent.push({ id: opts.operationId, workouts: input.share.workouts });
      return accept(input, opts);
    };
    consent.answer.set('acceptInvitation', err({ kind: 'unconfirmed' }));
    const user = userEvent.setup();
    render(
      <InvitationScreen
        data={consent}
        accountId={CLIENT.id}
        secret={{ token: TOKEN }}
        onAccepted={() => undefined}
        onDeclined={() => undefined}
        connectionsHref="/conexiuni"
        sharingHrefFor={async () => null}
      />,
    );
    await user.click(await screen.findByRole('button', { name: t('inv.accept') }));
    expect(await screen.findByRole('button', { name: t('action.retry') })).toBeTruthy();
    await user.click(screen.getByRole('checkbox', { name: t('inv.shareWorkouts') }));
    await user.click(screen.getByRole('button', { name: t('action.retry') }));
    expect(sent.map((s) => s.workouts)).toEqual([false, true]);
    expect(sent[1]?.id).not.toBe(sent[0]?.id);
  });
});
