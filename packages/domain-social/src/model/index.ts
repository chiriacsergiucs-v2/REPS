// The social model (Task 405, Epic 177): friendship, group, role and visibility values and their transitions. The
// database decides what is allowed (ADR-009); these rules only choose what a screen offers and name a refusal.
import { err, ok, type Result } from '@reps/shared/result';
import type { Uuid } from '@reps/shared/ids';

/** What a friend may see across one link; more values need the owner's answer (legal item 38). */
export type Visibility = 'none' | 'name';
export type FriendshipState = 'pending' | 'accepted';

export type Friendship = {
  friendshipId: Uuid;
  state: FriendshipState;
  /** True when the signed-in account sent the request. */
  requestedByMe: boolean;
  /** What the signed-in account lets this friend see. */
  visibility: Visibility;
  /** The friend's display name; null when they do not share it or have none. A received request shows it too. */
  name: string | null;
};

export type GroupRole = 'owner' | 'member';
export type MembershipState = 'invited' | 'member';
export type Group = { groupId: Uuid; name: string; role: GroupRole; state: MembershipState };
export type GroupMember = {
  role: GroupRole;
  state: MembershipState;
  isMe: boolean;
  /** The owner's handle for removing this member; null for everyone else. */
  memberId: Uuid | null;
  name: string | null;
};
export type GroupDetail = { groupId: Uuid; name: string; role: GroupRole; members: GroupMember[] };
/** A person the signed-in account blocked; nothing about them is shown. */
export type Block = { blockId: Uuid; createdAt: string };
export type SocialOverview = { code: string | null; friends: Friendship[]; groups: Group[]; blocked: Block[] };

export type FriendshipAction = 'accept' | 'remove';
export type TransitionError = { kind: 'invalid_transition' };

/** The state after an action; `null` means the link is gone. Only the receiving side accepts a pending request. */
export function transition(
  link: Pick<Friendship, 'state' | 'requestedByMe'>,
  action: FriendshipAction,
): Result<FriendshipState | null, TransitionError> {
  if (action === 'remove') return ok(null);
  return link.state === 'pending' && !link.requestedByMe ? ok('accepted') : err({ kind: 'invalid_transition' });
}

export const GROUP_NAME_MAX = 64;
