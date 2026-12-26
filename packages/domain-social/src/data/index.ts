// social data (Task 405): the commands go through the command layer (C-PL-01) and the two reads through the backend
// door; the database decides what each account sees (ADR-009). Nothing is logged (QG-05). The friend code is a secret
// a person hands over, so requests are sent without a device record (retryCommand).
import { callFunction, readError, type ReadError as BackendReadError } from '@reps/backend';
import { retryCommand, type CommandError, type RunOptions } from '@reps/backend';
import { err, ok, type Result } from '@reps/shared/result';
import type { Invalid, NotFound } from '@reps/shared/errors';
import type { Uuid } from '@reps/shared/ids';
import type { GroupDetail, SocialOverview, Visibility } from '../model/index.ts';

export type SocialReadError = BackendReadError | Invalid;
export type SocialCommandError = CommandError<NotFound | Invalid>;
export type SocialCommandOpts = Pick<RunOptions, 'operationId' | 'accountId'>;
type Done = Promise<Result<unknown, SocialCommandError>>;

export interface SocialData {
  overview(): Promise<Result<SocialOverview, NotFound | SocialReadError>>;
  getGroup(input: { groupId: string }): Promise<Result<GroupDetail, NotFound | SocialReadError>>;
  getFriendCode(opts: SocialCommandOpts): Done;
  requestFriend(input: { code: string; shareName: boolean }, opts: SocialCommandOpts): Done;
  acceptFriend(input: { friendshipId: Uuid; shareName: boolean }, opts: SocialCommandOpts): Done;
  removeFriend(input: { friendshipId: Uuid }, opts: SocialCommandOpts): Done;
  setFriendVisibility(input: { friendshipId: Uuid; visibility: Visibility }, opts: SocialCommandOpts): Done;
  /** The old code stops working. */
  rotateFriendCode(opts: SocialCommandOpts): Done;
  /** Ends the link and refuses later requests from that person. */
  blockFriend(input: { friendshipId: Uuid }, opts: SocialCommandOpts): Done;
  unblock(input: { blockId: Uuid }, opts: SocialCommandOpts): Done;
  createGroup(input: { name: string }, opts: SocialCommandOpts): Done;
  inviteToGroup(input: { groupId: Uuid; friendshipId: Uuid }, opts: SocialCommandOpts): Done;
  joinGroup(input: { groupId: Uuid }, opts: SocialCommandOpts): Done;
  leaveGroup(input: { groupId: Uuid }, opts: SocialCommandOpts): Done;
  /** Owner only: removes a member or cancels an invitation. */
  removeGroupMember(input: { groupId: Uuid; memberId: Uuid }, opts: SocialCommandOpts): Done;
}

type Body<T> = { ok: true; value: T } | { ok: false; error: { kind: string } };

/** A read function's typed answer; a definite refusal keeps its kind, anything else reads as `unconfirmed`. */
async function read<T>(name: string, args: Record<string, unknown>): Promise<Result<T, NotFound | SocialReadError>> {
  const outcome = await callFunction(name, args);
  if (outcome.kind !== 'answer') return err(readError(outcome));
  const body = outcome.body as Body<T>;
  if (body.ok) return ok(body.value);
  if (body.error.kind === 'not_found') return err({ kind: 'not_found' } as NotFound);
  if (body.error.kind === 'unauthenticated') return err({ kind: 'unauthenticated' });
  if (body.error.kind === 'invalid') return err(body.error as Invalid);
  return err({ kind: 'unconfirmed' });
}

const send = (name: Parameters<typeof retryCommand>[0], args: Record<string, unknown>, opts: SocialCommandOpts): Done =>
  retryCommand<unknown, NotFound | Invalid>(name, args, opts.operationId);

export const socialData: SocialData = {
  overview: () => read<SocialOverview>('social_overview', {}),
  getGroup: ({ groupId }) => read<GroupDetail>('social_get_group', { p_group_id: groupId }),
  getFriendCode: (opts) => send('social_get_friend_code', {}, opts),
  requestFriend: ({ code, shareName }, opts) =>
    send('social_request_friend', { p_code: code, p_share_name: shareName }, opts),
  acceptFriend: ({ friendshipId, shareName }, opts) =>
    send('social_accept_friend', { p_friendship_id: friendshipId, p_share_name: shareName }, opts),
  removeFriend: ({ friendshipId }, opts) => send('social_remove_friend', { p_friendship_id: friendshipId }, opts),
  setFriendVisibility: ({ friendshipId, visibility }, opts) =>
    send('social_set_friend_visibility', { p_friendship_id: friendshipId, p_visibility: visibility }, opts),
  rotateFriendCode: (opts) => send('social_rotate_friend_code', {}, opts),
  blockFriend: ({ friendshipId }, opts) => send('social_block_friend', { p_friendship_id: friendshipId }, opts),
  unblock: ({ blockId }, opts) => send('social_unblock', { p_block_id: blockId }, opts),
  createGroup: ({ name }, opts) => send('social_create_group', { p_name: name }, opts),
  inviteToGroup: ({ groupId, friendshipId }, opts) =>
    send('social_invite_to_group', { p_group_id: groupId, p_friendship_id: friendshipId }, opts),
  joinGroup: ({ groupId }, opts) => send('social_join_group', { p_group_id: groupId }, opts),
  leaveGroup: ({ groupId }, opts) => send('social_leave_group', { p_group_id: groupId }, opts),
  removeGroupMember: ({ groupId, memberId }, opts) =>
    send('social_remove_group_member', { p_group_id: groupId, p_member_id: memberId }, opts),
};
