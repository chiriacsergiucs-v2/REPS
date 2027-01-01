// Task 406 (friends list, request and group screens) through the real app, with the social adapter replaced by an
// in-memory fake. Role and Romanian text queries only, at phone and desktop width.
import { screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { tSocial } from '@reps/i18n/social';
import type { SocialData } from '@reps/domain-social/data';
import type { GroupDetail, SocialOverview } from '@reps/domain-social/model';
import { err, ok } from '@reps/shared/result';
import { CLIENT, expectHeadingOutline, renderApp, WIDTHS } from './setup.tsx';
import './modules/social.ts';

const F = 'aa000000-0000-4000-8000-000000000001';
const G = 'bb000000-0000-4000-8000-000000000002';
const M = 'cc000000-0000-4000-8000-000000000003';

const social = vi.hoisted(() => ({ data: {} as Record<string, ReturnType<typeof vi.fn>> }));
vi.mock('../../apps/web/src/domains/social/index.ts', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  socialData: new Proxy({}, { get: (_t, name: string) => social.data[name] }),
}));

function fake(over: { overview?: Partial<SocialOverview>; group?: GroupDetail | null } = {}) {
  const overview: SocialOverview = { code: null, friends: [], groups: [], blocked: [], ...over.overview };
  const done = () => vi.fn(async () => ok({}));
  social.data = {
    overview: vi.fn(async () => ok(overview)),
    getGroup: vi.fn(async () => (over.group ? ok(over.group) : err({ kind: 'not_found' }))),
    getFriendCode: done(),
    requestFriend: done(),
    acceptFriend: done(),
    removeFriend: done(),
    setFriendVisibility: done(),
    createGroup: done(),
    rotateFriendCode: done(),
    blockFriend: done(),
    unblock: done(),
    inviteToGroup: done(),
    joinGroup: done(),
    leaveGroup: done(),
    removeGroupMember: done(),
  } satisfies Record<keyof SocialData, unknown>;
  return social.data;
}

const link = (state: 'pending' | 'accepted', requestedByMe: boolean, name: string | null = null) => ({
  friendshipId: F as never,
  state,
  requestedByMe,
  visibility: 'none' as const,
  name,
});
const input = (name: string) => social.data[name]?.mock.calls[0]?.[0];
const find = (name: string) => screen.findByRole('button', { name });

beforeEach(() => fake());

describe.each(WIDTHS)('Task 406 at %i px', (width) => {
  const open = (route = '/cont/prieteni') => renderApp({ route, account: CLIENT, width });

  test('the list says what friends may see and that there are none yet', async () => {
    open();
    expect(await screen.findByRole('heading', { level: 1, name: tSocial('social.friends.title') })).toBeTruthy();
    expect(await screen.findByText(tSocial('social.friends.empty'))).toBeTruthy();
    expect(screen.getByText(tSocial('social.friends.privacy'))).toBeTruthy();
    expect(screen.getByText(tSocial('social.group.empty'))).toBeTruthy();
    expectHeadingOutline();
  });

  test('a request is accepted without sharing my name unless I tick it', async () => {
    const data = fake({ overview: { friends: [link('pending', false)] } });
    const { user } = open();
    await user.click(await find(tSocial('social.friends.accept')));
    await waitFor(() => expect(data.acceptFriend).toHaveBeenCalledTimes(1));
    expect(input('acceptFriend')).toEqual({ friendshipId: F, shareName: false });
  });

  // Audit fc4 B5 (UI-8): a refusal shows beside the control that was pressed.
  test('a refused accept is said in the row of that request', async () => {
    const data = fake({
      overview: {
        friends: [link('pending', false, 'Bogdan'), { ...link('pending', false, 'Ana'), friendshipId: G as never }],
      },
    });
    data.acceptFriend?.mockResolvedValue(err({ kind: 'offline' }) as never);
    const { user } = open();
    const row = (await screen.findByText('Ana')).closest('li') as HTMLElement;
    await user.click(within(row).getByRole('button', { name: new RegExp(tSocial('social.friends.accept')) }));
    const alert = await within(row).findByRole('alert');
    expect(alert.textContent).not.toBe('');
    expect(screen.getAllByRole('alert').filter((a) => a.textContent !== '')).toEqual([alert]);
  });

  test('a refused group creation keeps the person in the name field', async () => {
    const data = fake();
    data.createGroup?.mockResolvedValue(err({ kind: 'invalid', code: 'too_many', field: 'name' }) as never);
    const { user } = open();
    await user.type(await screen.findByRole('textbox', { name: tSocial('social.group.name') }), 'Mers');
    await user.click(screen.getByRole('button', { name: tSocial('social.group.create') }));
    expect(await screen.findByText(tSocial('social.group.full'))).toBeTruthy();
    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getByRole('textbox', { name: tSocial('social.group.name') })),
    );
  });

  test('focus follows the button that an accepted request, a joined group and a shown code take away', async () => {
    const group = { groupId: G as never, name: 'Alergare', role: 'member' };
    const data = fake({
      overview: { friends: [link('pending', false)], groups: [{ ...group, state: 'invited' }] as never },
    });
    const show = (over: object) =>
      data.overview?.mockResolvedValue(ok({ code: null, friends: [], groups: [], blocked: [], ...over }) as never);
    const { user } = open();
    show({ friends: [link('accepted', false, 'Bogdan')], groups: [{ ...group, state: 'invited' }] });
    await user.click(await find(tSocial('social.friends.accept')));
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Bogdan' })));
    show({ friends: [link('accepted', false, 'Bogdan')], groups: [{ ...group, state: 'member' }] });
    await user.click(await find(tSocial('social.group.join')));
    await waitFor(() => expect(document.activeElement?.id).toBe('social-groups'));
    show({ code: '0123456789abcdef' });
    await user.click(await find(tSocial('social.code.show')));
    await waitFor(() => expect(document.activeElement?.textContent).toBe('0123456789abcdef'));
  });

  test('an accepted friend is removed only after confirming', async () => {
    const data = fake({ overview: { friends: [link('accepted', true, 'Bogdan')] } });
    const { user } = open();
    expect(await screen.findByRole('heading', { name: 'Bogdan' })).toBeTruthy();
    await user.click(await find(tSocial('social.friends.remove')));
    const dialog = await screen.findByRole('alertdialog', { name: tSocial('social.friends.removeConfirm') });
    expect(data.removeFriend).not.toHaveBeenCalled();
    await user.click(within(dialog).getByRole('button', { name: tSocial('social.friends.remove') }));
    await waitFor(() => expect(data.removeFriend).toHaveBeenCalledTimes(1));
  });

  test('a received request shows the sender, who can be blocked after confirming', async () => {
    const data = fake({ overview: { friends: [link('pending', false, 'Bogdan')] } });
    const { user } = open();
    expect(await screen.findByText('Bogdan')).toBeTruthy();
    await user.click(await find(tSocial('social.friends.block')));
    const dialog = await screen.findByRole('alertdialog', { name: tSocial('social.friends.blockConfirm') });
    expect(data.blockFriend).not.toHaveBeenCalled();
    await user.click(within(dialog).getByRole('button', { name: tSocial('social.friends.block') }));
    await waitFor(() => expect(data.blockFriend).toHaveBeenCalledTimes(1));
    expect(input('blockFriend')).toEqual({ friendshipId: F });
  });

  test('the code is replaced only after confirming, and a blocked person can be unblocked', async () => {
    const data = fake({
      overview: { code: '0123456789abcdef', blocked: [{ blockId: M as never, createdAt: '2026-12-26T00:00:00Z' }] },
    });
    const { user } = open();
    await user.click(await find(tSocial('social.code.rotate')));
    const dialog = await screen.findByRole('alertdialog', { name: tSocial('social.code.rotateConfirm') });
    expect(data.rotateFriendCode).not.toHaveBeenCalled();
    await user.click(within(dialog).getByRole('button', { name: tSocial('social.code.rotate') }));
    await waitFor(() => expect(data.rotateFriendCode).toHaveBeenCalledTimes(1));
    await user.click(await find(tSocial('social.blocked.unblockName', { n: '1' })));
    await waitFor(() => expect(data.unblock).toHaveBeenCalledTimes(1));
    expect(input('unblock')).toEqual({ blockId: M });
  });

  test('a friend by code: an empty code is refused, a sent request returns to the list', async () => {
    const data = fake();
    const { user } = open('/cont/prieteni/cerere');
    await user.click(await find(tSocial('social.request.send')));
    expect(screen.getByText(tSocial('social.request.required'))).toBeTruthy();
    expect(data.requestFriend).not.toHaveBeenCalled();
    await user.type(screen.getByRole('textbox', { name: tSocial('social.request.code') }), ' abc ');
    await user.click(screen.getByRole('button', { name: tSocial('social.request.send') }));
    await screen.findByRole('heading', { level: 1, name: tSocial('social.friends.title') });
    expect(input('requestFriend')).toEqual({ code: 'abc', shareName: false });
  });

  test('an unknown code is said in Romanian', async () => {
    const data = fake();
    data.requestFriend?.mockResolvedValue(err({ kind: 'not_found' }) as never);
    const { user } = open('/cont/prieteni/cerere');
    await user.type(await screen.findByRole('textbox', { name: tSocial('social.request.code') }), 'abc');
    await user.click(screen.getByRole('button', { name: tSocial('social.request.send') }));
    expect((await screen.findByRole('alert')).textContent).toBe(tSocial('social.request.notFound'));
    // The refused form keeps the person in its field (fc4 B5).
    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getByRole('textbox', { name: tSocial('social.request.code') })),
    );
  });

  test('a group invitation is joined, and a group is created', async () => {
    const data = fake({
      overview: { groups: [{ groupId: G as never, name: 'Alergare', role: 'member', state: 'invited' }] },
    });
    const { user } = open();
    await user.click(await find(tSocial('social.group.join')));
    await waitFor(() => expect(data.joinGroup).toHaveBeenCalledTimes(1));
    expect(input('joinGroup')).toEqual({ groupId: G });
    await user.type(screen.getByRole('textbox', { name: tSocial('social.group.name') }), 'Mers');
    await user.click(screen.getByRole('button', { name: tSocial('social.group.create') }));
    await waitFor(() => expect(data.createGroup).toHaveBeenCalledTimes(1));
    expect(input('createGroup')).toEqual({ name: 'Mers' });
  });

  test('a group I may not see reads as not found', async () => {
    fake({ group: null });
    open(`/cont/prieteni/grup/${G}`);
    expect(await screen.findByText(tSocial('social.group.notFound'))).toBeTruthy();
  });

  const group = (role: 'owner' | 'member'): GroupDetail => ({
    groupId: G as never,
    name: 'Alergare',
    role,
    members: [
      { role: 'owner', state: 'member', isMe: role === 'owner', memberId: null, name: null },
      {
        role: 'member',
        state: 'member',
        isMe: role === 'member',
        memberId: role === 'owner' ? (M as never) : null,
        name: 'Bogdan',
      },
    ],
  });

  test('a member leaves after confirming and is offered no removal', async () => {
    const data = fake({ group: group('member') });
    // The answer takes as long as a request does, after the closing dialog has taken back its history entry.
    data.leaveGroup?.mockImplementation(() => new Promise((done) => setTimeout(() => done(ok({})), 30)));
    const { user } = open(`/cont/prieteni/grup/${G}`);
    await user.click(await find(tSocial('social.group.leave')));
    expect(screen.queryByRole('button', { name: tSocial('social.group.remove', { name: 'Bogdan' }) })).toBeNull();
    const dialog = await screen.findByRole('alertdialog', { name: tSocial('social.group.leaveConfirm') });
    await user.click(within(dialog).getByRole('button', { name: tSocial('social.group.leave') }));
    await screen.findByRole('heading', { level: 1, name: tSocial('social.friends.title') });
    expect(input('leaveGroup')).toEqual({ groupId: G });
  });

  test('an owner with no accepted friend is told why and led to add one', async () => {
    fake({ group: group('owner') });
    open(`/cont/prieteni/grup/${G}`);
    expect(await screen.findByText(tSocial('social.group.noFriends'))).toBeTruthy();
    expect(screen.getByRole('link', { name: tSocial('social.request.title') }).getAttribute('href')).toContain(
      '/cont/prieteni/cerere',
    );
  });

  test('the owner removes a member after confirming', async () => {
    const data = fake({ group: group('owner') });
    const { user } = open(`/cont/prieteni/grup/${G}`);
    await user.click(await find(tSocial('social.group.remove', { name: 'Bogdan' })));
    const dialog = await screen.findByRole('alertdialog', { name: tSocial('social.group.removeConfirm') });
    expect(data.removeGroupMember).not.toHaveBeenCalled();
    await user.click(within(dialog).getByRole('button', { name: tSocial('social.group.removeAction') }));
    await waitFor(() => expect(data.removeGroupMember).toHaveBeenCalledTimes(1));
    expect(input('removeGroupMember')).toEqual({ groupId: G, memberId: M });
  });
});

describe('retry ids (G-027)', () => {
  test('an unanswered command is resent under the same id', async () => {
    const data = fake();
    data.requestFriend?.mockResolvedValue(err({ kind: 'unconfirmed' }) as never);
    const { user } = renderApp({ route: '/cont/prieteni/cerere', account: CLIENT });
    await user.type(await screen.findByRole('textbox', { name: tSocial('social.request.code') }), 'abc');
    await user.click(screen.getByRole('button', { name: tSocial('social.request.send') }));
    await screen.findByRole('alert');
    await user.click(screen.getByRole('button', { name: tSocial('social.request.send') }));
    await waitFor(() => expect(data.requestFriend).toHaveBeenCalledTimes(2));
    const ids = data.requestFriend?.mock.calls.map((c) => (c[1] as { operationId: string }).operationId);
    expect(ids?.[1]).toBe(ids?.[0]);
  });
});
