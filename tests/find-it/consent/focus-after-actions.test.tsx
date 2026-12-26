// Focus after the action and view swaps of the connection screens (audit batch B010, P5-25; useFocusAfterRemoval
// wiring): SCR-041 pending invitations, SCR-040 the withheld link and SCR-033 sharing. Focus is on the new heading,
// result or neighbour row, never on the body.
import { screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';
import { t } from '@reps/i18n';
import type { Profile } from '../../../apps/web/src/domains/identity/index.ts';
import { ok } from '@reps/shared/result';
import type { Instant } from '@reps/shared/time';
import { ALEX, connection, fakeConsent, invitation } from '../fakes/consent.ts';
import { fakeIdentity } from '../fakes/identity.ts';
import { CLIENT, renderApp, WIDTHS } from '../setup.tsx';
import { resetStrength } from '../strength/strength-render.tsx';

afterEach(resetStrength);

const TRAINER = { id: ALEX.id, email: ALEX.email };

describe.each(WIDTHS)('SCR-041 focus at %i px', (width) => {
  const open = (labels: string[]) => {
    const consent = fakeConsent({ me: TRAINER.id, invitations: labels.map((label) => invitation({ label })) });
    return renderApp({ route: '/conexiuni/invitatii', width, account: TRAINER, data: { consent } });
  };
  const cancel = async (user: ReturnType<typeof open>['user'], label: string) => {
    await user.click(await screen.findByRole('button', { name: t('pending.cancelFor', { label }) }));
    const dialog = screen.getByRole('alertdialog', { name: t('pending.cancelConfirm', { label }) });
    await user.click(within(dialog).getByRole('button', { name: t('pending.cancel') }));
    await waitFor(() => expect(screen.queryByRole('heading', { level: 2, name: label })).toBeNull());
  };

  test('cancelling a row moves focus to the neighbour row', async () => {
    const { user } = open(['Ana', 'Bogdan']);
    await cancel(user, 'Ana');
    await waitFor(() =>
      expect(document.activeElement).toBe(
        screen.getByRole('button', { name: t('pending.reissueFor', { label: 'Bogdan' }) }),
      ),
    );
  });

  test('cancelling the only row moves focus to the screen heading', async () => {
    const { user } = open(['Ana']);
    await cancel(user, 'Ana');
    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1, name: t('pending.title') })),
    );
  });

  test('a new link puts focus on the link field', async () => {
    const { user } = open(['Ana']);
    await user.click(await screen.findByRole('button', { name: t('pending.reissueFor', { label: 'Ana' }) }));
    const dialog = screen.getByRole('alertdialog', { name: t('pending.reissueConfirm') });
    await user.click(within(dialog).getByRole('button', { name: t('pending.reissue') }));
    const link = await screen.findByLabelText(t('invite.link'));
    await waitFor(() => expect(document.activeElement).toBe(link));
  });
});

describe.each(WIDTHS)('SCR-040 focus at %i px', (width) => {
  test('a withheld link and its reissue keep focus on the heading or the result', async () => {
    const row = invitation({ trainerId: CLIENT.id });
    const consent = fakeConsent({ invitations: [row] });
    consent.answer.set('createInvitation', { ok: true, value: { invitationId: row.id } });
    const identity = fakeIdentity();
    const profile: Profile = {
      id: CLIENT.id,
      email: CLIENT.email,
      displayName: 'Alex',
      createdAt: '2026-12-01T00:00:00.000Z' as Instant,
    };
    identity.getMyProfile = async () => ok(profile);
    const { user } = renderApp({ route: '/conexiuni/invita', width, account: CLIENT, data: { consent, identity } });
    await user.type(await screen.findByLabelText(t('invite.label')), 'Ana');
    const create = screen.getByRole('button', { name: t('invite.create') });
    await waitFor(() => expect(create.getAttribute('aria-disabled')).toBeNull());
    await user.click(create);
    const reissue = await screen.findByRole('button', { name: t('pending.reissue') });
    const heading = screen.getByRole('heading', { level: 1, name: t('invite.title') });
    await waitFor(() => expect([heading, reissue]).toContain(document.activeElement));

    await user.click(reissue);
    const link = await screen.findByLabelText(t('invite.link'));
    await waitFor(() => expect([heading, link]).toContain(document.activeElement));
  });
});

describe.each(WIDTHS)('SCR-033 focus at %i px', (width) => {
  const open = () => {
    const consent = fakeConsent({ me: CLIENT.id });
    const pair = connection(CLIENT.id);
    consent.connections.push(pair);
    let release!: () => void;
    consent.gate = new Promise<void>((resolve) => (release = resolve));
    const rendered = renderApp({
      route: `/conexiuni/antrenor/${pair.relationshipId}`,
      width,
      account: CLIENT,
      data: { consent },
    });
    return { ...rendered, release };
  };
  const workouts = () => screen.getByRole('group', { name: t('sharing.workouts') });

  test('a cancelled confirmation returns focus to the button that opened it', async () => {
    const { user } = open();
    const revoke = await within(await screen.findByRole('group', { name: t('sharing.workouts') })).findByRole(
      'button',
      { name: t('sharing.revoke') },
    );
    await user.click(revoke);
    await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: t('action.cancel') }));
    expect(document.activeElement).toBe(revoke);
  });

  test('a confirmed change puts focus on its category, before and after the server answers', async () => {
    const { user, release } = open();
    await user.click(
      await within(await screen.findByRole('group', { name: t('sharing.workouts') })).findByRole('button', {
        name: t('sharing.revoke'),
      }),
    );
    await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: t('sharing.revoke') }));
    expect(await within(workouts()).findByText(t('sharing.requested'))).toBeTruthy();
    expect(document.activeElement).toBe(workouts());
    release();
    expect(await within(workouts()).findByText(t('sharing.notShared'))).toBeTruthy();
    expect(document.activeElement).toBe(workouts());
  });
});
