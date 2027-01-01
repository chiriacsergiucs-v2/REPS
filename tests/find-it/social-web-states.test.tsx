// The friends and group screens when something leaves or fails: where focus goes after a row is removed, what an
// offline or unanswered command says, and the group's friends read failing on its own. Social adapter faked.
import { screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { t } from '@reps/i18n';
import { tSocial } from '@reps/i18n/social';
import type { GroupDetail, SocialOverview } from '@reps/domain-social/model';
import { err, ok } from '@reps/shared/result';
import { CLIENT, renderApp } from './setup.tsx';
import './modules/social.ts';

const F1 = 'aa000000-0000-4000-8000-000000000001';
const F2 = 'aa000000-0000-4000-8000-000000000002';
const G = 'bb000000-0000-4000-8000-000000000002';
const M1 = 'cc000000-0000-4000-8000-000000000003';
const M2 = 'cc000000-0000-4000-8000-000000000004';

const social = vi.hoisted(() => ({ data: {} as Record<string, ReturnType<typeof vi.fn>> }));
vi.mock('../../apps/web/src/domains/social/index.ts', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  socialData: new Proxy({}, { get: (_t, name: string) => social.data[name] }),
}));

const EMPTY: SocialOverview = { code: null, friends: [], groups: [], blocked: [] };
beforeEach(() => {
  social.data = { overview: vi.fn(async () => ok(EMPTY)) };
});

const sent = (id: string) => ({
  friendshipId: id as never,
  state: 'pending' as const,
  requestedByMe: true,
  visibility: 'none' as const,
  name: null,
});
/** The fake call of that name, set up before it is used. */
const read = (name: string) => social.data[name] as ReturnType<typeof vi.fn>;
const open = (route = '/cont/prieteni') => renderApp({ route, account: CLIENT });
const find = (name: string) => screen.findByRole('button', { name });
const named = (action: string, item: string) => t('a11y.itemAction', { action, item });

describe('focus after a removal', () => {
  test('same-named requests are told apart, and cancelling one moves focus to its neighbour', async () => {
    read('overview').mockResolvedValueOnce(ok({ ...EMPTY, friends: [sent(F1), sent(F2)] }));
    read('overview').mockResolvedValue(ok({ ...EMPTY, friends: [sent(F2)] }));
    social.data.removeFriend = vi.fn(async () => ok({}));
    const { user } = open();
    const cancel = tSocial('social.friends.cancel');
    const first = named(cancel, tSocial('social.friends.outgoing'));
    await user.click(await find(t('a11y.ordinalItem', { item: first, n: '1' })));
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: cancel })));
  });

  test('declining the only group invitation moves focus to the groups heading', async () => {
    const invited = { groupId: G as never, name: 'Alergare', role: 'member' as const, state: 'invited' as const };
    read('overview').mockResolvedValueOnce(ok({ ...EMPTY, groups: [invited] }));
    social.data.leaveGroup = vi.fn(async () => ok({}));
    const { user } = open();
    await user.click(await find(tSocial('social.group.decline')));
    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getByRole('heading', { name: tSocial('social.group.heading') })),
    );
  });

  test('removing a group member moves focus to the next member’s removal', async () => {
    const member = (memberId: string, name: string) => ({
      role: 'member' as const,
      state: 'member' as const,
      isMe: false,
      memberId: memberId as never,
      name,
    });
    const group = (members: GroupDetail['members']): GroupDetail => ({
      groupId: G as never,
      name: 'Alergare',
      role: 'owner',
      members,
    });
    social.data.getGroup = vi.fn(async () => ok(group([member(M2, 'Dan')])));
    read('getGroup').mockResolvedValueOnce(ok(group([member(M1, 'Bogdan'), member(M2, 'Dan')])));
    social.data.removeGroupMember = vi.fn(async () => ok({}));
    const { user } = open(`/cont/prieteni/grup/${G}`);
    await user.click(await find(tSocial('social.group.remove', { name: 'Bogdan' })));
    const dialog = await screen.findByRole('alertdialog', { name: tSocial('social.group.removeConfirm') });
    await user.click(within(dialog).getByRole('button', { name: tSocial('social.group.removeAction') }));
    await waitFor(() =>
      expect(document.activeElement).toBe(
        screen.getByRole('button', { name: tSocial('social.group.remove', { name: 'Dan' }) }),
      ),
    );
  });
});

describe('what a failed command says', () => {
  const incoming = { ...sent(F1), requestedByMe: false };

  test.each([
    { kind: 'offline', text: 'error.offlineWrite', reads: 1 },
    { kind: 'unconfirmed', text: 'state.unconfirmed', reads: 2 },
  ] as const)('$kind is said as such; only an unanswered one reads the list again', async ({ kind, text, reads }) => {
    read('overview').mockResolvedValue(ok({ ...EMPTY, friends: [incoming] }));
    social.data.acceptFriend = vi.fn(async () => err({ kind }));
    const { user } = open();
    await user.click(await find(tSocial('social.friends.accept')));
    expect((await screen.findByRole('alert')).textContent).toBe(t(text));
    await waitFor(() => expect(social.data.overview).toHaveBeenCalledTimes(reads));
  });
});

test('a failed friends read in a group of mine is said with a retry that brings the invitations', async () => {
  social.data.getGroup = vi.fn(async () =>
    ok({ groupId: G as never, name: 'Alergare', role: 'owner' as const, members: [] }),
  );
  read('overview').mockResolvedValueOnce(err({ kind: 'unavailable' }));
  read('overview').mockResolvedValue(ok({ ...EMPTY, friends: [{ ...sent(F1), state: 'accepted', name: 'Bogdan' }] }));
  const { user } = open(`/cont/prieteni/grup/${G}`);
  await user.click(await find(t('action.retry')));
  expect(await find(tSocial('social.group.invite', { name: 'Bogdan' }))).toBeTruthy();
  expect(screen.queryByRole('alert')).toBeNull();
});

describe('one way back from a group (UI audit 2027-01-01)', () => {
  test('the group screen has the back control and no second link to the friends list', async () => {
    social.data.getGroup = vi.fn(async () =>
      ok({ groupId: G as never, name: 'Alergare', role: 'member' as const, members: [] } satisfies GroupDetail),
    );
    open(`/cont/prieteni/grup/${G}`);
    await screen.findByRole('heading', { name: tSocial('social.group.members') });
    expect(screen.getAllByRole('button', { name: t('action.back') })).toHaveLength(1);
    expect(within(screen.getByRole('main')).queryByRole('link')).toBeNull();
  });
});
