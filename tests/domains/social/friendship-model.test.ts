// Tasks 405 and 404: friendship transitions are typed, and the adapter passes only what the functions take, with typed
// read failures. A group that may not be seen reads as not found.
import { beforeEach, describe, expect, test, vi } from 'vitest';
import type { Uuid } from '@reps/shared/ids';

const door = vi.hoisted(() => ({ callFunction: vi.fn(), retry: vi.fn() }));
vi.mock('@reps/backend', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@reps/backend')>()),
  callFunction: door.callFunction,
  retryCommand: door.retry,
}));

const { socialData } = await import('@reps/domain-social/data');
const { transition, GROUP_NAME_MAX } = await import('@reps/domain-social/model');

const ID = 'aa000000-0000-4000-8000-000000000001' as Uuid;
const opts = { operationId: 'op' as never, accountId: 'me' as never };

beforeEach(() => {
  door.callFunction.mockReset();
  door.retry.mockReset();
});

describe('friendship transitions', () => {
  test('only the receiver accepts a pending request', () => {
    expect(transition({ state: 'pending', requestedByMe: false }, 'accept')).toEqual({ ok: true, value: 'accepted' });
    const refused = { ok: false, error: { kind: 'invalid_transition' } };
    expect(transition({ state: 'pending', requestedByMe: true }, 'accept')).toEqual(refused);
    expect(transition({ state: 'accepted', requestedByMe: false }, 'accept')).toEqual(refused);
    expect(transition({ state: 'accepted', requestedByMe: true }, 'accept')).toEqual(refused);
  });

  test('either side removes a link in any state', () => {
    for (const state of ['pending', 'accepted'] as const) {
      for (const requestedByMe of [true, false]) {
        expect(transition({ state, requestedByMe }, 'remove')).toEqual({ ok: true, value: null });
      }
    }
  });

  test('a group name has the length the database checks', () => expect(GROUP_NAME_MAX).toBe(64));
});

describe('socialData', () => {
  const answer = (body: unknown) => door.callFunction.mockResolvedValue({ kind: 'answer', body });

  test('a group not found and a server error are typed', async () => {
    answer({ ok: false, error: { kind: 'not_found' } });
    expect(await socialData.getGroup({ groupId: ID })).toEqual({ ok: false, error: { kind: 'not_found' } });
    answer({ ok: false, error: { kind: 'boom' } });
    expect(await socialData.getGroup({ groupId: ID })).toEqual({ ok: false, error: { kind: 'unconfirmed' } });
    answer({ ok: false, error: { kind: 'unauthenticated' } });
    expect(await socialData.overview()).toEqual({ ok: false, error: { kind: 'unauthenticated' } });
  });

  test('a database fault carries no SQLSTATE', async () => {
    door.callFunction.mockResolvedValue({ kind: 'sql_error', sqlstate: '42501' });
    expect(await socialData.overview()).toEqual({ ok: false, error: { kind: 'unconfirmed' } });
  });

  test('each command sends the function arguments and never the actor', async () => {
    await socialData.requestFriend({ code: 'c', shareName: false }, opts);
    await socialData.acceptFriend({ friendshipId: ID, shareName: true }, opts);
    await socialData.removeFriend({ friendshipId: ID }, opts);
    await socialData.createGroup({ name: 'g' }, opts);
    await socialData.joinGroup({ groupId: ID }, opts);
    await socialData.leaveGroup({ groupId: ID }, opts);
    await socialData.removeGroupMember({ groupId: ID, memberId: ID }, opts);
    expect(door.retry.mock.calls.map((c) => c.slice(0, 3))).toEqual([
      ['social_request_friend', { p_code: 'c', p_share_name: false }, 'op'],
      ['social_accept_friend', { p_friendship_id: ID, p_share_name: true }, 'op'],
      ['social_remove_friend', { p_friendship_id: ID }, 'op'],
      ['social_create_group', { p_name: 'g' }, 'op'],
      ['social_join_group', { p_group_id: ID }, 'op'],
      ['social_leave_group', { p_group_id: ID }, 'op'],
      ['social_remove_group_member', { p_group_id: ID, p_member_id: ID }, 'op'],
    ]);
  });
});
