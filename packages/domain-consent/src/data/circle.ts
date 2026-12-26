// Care Circle data (Task 390): the commands of Task 389 and the member reads, which row-level security limits to the
// caller's own memberships and permitted events (ADR-009). The invitation code is shown once and never stored.
import {
  callFunction,
  query,
  readError,
  retryCommand,
  runCommand,
  type CommandError,
  type RunOptions,
} from '@reps/backend';
import type { ReadError } from '@reps/backend';
import { err, ok, type Result } from '@reps/shared/result';
import type { AccountId, OperationId, Uuid } from '@reps/shared/ids';
import type { Instant } from '@reps/shared/time';
import {
  CIRCLE_EVENTS_MAX,
  type Circle,
  type CircleError,
  type CircleEvent,
  type CircleKind,
  type CirclePermission,
  type CircleRoster,
} from '../model/circle.ts';
import type { NotFound } from '@reps/shared/errors';

type Opts = Pick<RunOptions, 'operationId' | 'accountId'>;

export interface CircleData {
  listCircles(): Promise<Result<Circle[], ReadError>>;
  /** Newest first, only the kinds the caller may read. */
  listEvents(input: { profileId: Uuid; accountId: AccountId }): Promise<Result<CircleEvent[], ReadError>>;
  /** Guardian only. */
  roster(input: { circleId: Uuid }): Promise<Result<CircleRoster, ReadError | NotFound>>;
  removeMember(
    input: { circleId: Uuid; memberId: Uuid },
    opts: Opts,
  ): Promise<Result<unknown, CommandError<CircleError>>>;
  cancelInvitation(input: { invitationId: Uuid }, opts: Opts): Promise<Result<unknown, CommandError<CircleError>>>;
  leaveCircle(input: { circleId: Uuid }, opts: Opts): Promise<Result<unknown, CommandError<CircleError>>>;
  /** Guardian only. */
  deleteEvent(input: { eventId: Uuid }, opts: Opts): Promise<Result<unknown, CommandError<CircleError>>>;
  /** Guardian only: the child profile and everything recorded for it go too. */
  deleteCircle(input: { circleId: Uuid }, opts: Opts): Promise<Result<unknown, CommandError<CircleError>>>;
  createCircle(input: { role: string }, opts: Opts): Promise<Result<{ circleId: Uuid }, CommandError<CircleError>>>;
  /** `code` is absent on a replayed answer: the guardian invites again. */
  inviteMember(
    input: { circleId: Uuid; role: string; permissions: CirclePermission[] },
    opts: Opts,
  ): Promise<Result<{ code?: string }, CommandError<CircleError>>>;
  acceptInvitation(
    input: { code: string },
    opts: { operationId: OperationId },
  ): Promise<Result<{ circleId: Uuid }, CommandError<CircleError>>>;
  logEvent(
    input: { circleId: Uuid; kind: CircleKind; occurredAt: Instant },
    opts: Opts,
  ): Promise<Result<unknown, CommandError<CircleError>>>;
}

type EventRow = { id: string; kind: CircleKind; occurred_at: string; actor_id: string | null; recorded_role: string };

export const circleData: CircleData = {
  async listCircles() {
    const members = await query<{ circle_id: string; role: string }>('consent_circle_members', 'circle_id, role');
    if (!members.ok) return err(readError(members.error));
    const circles = await query<{ id: string; subject_profile_id: string }>(
      'consent_circles',
      'id, subject_profile_id',
    );
    if (!circles.ok) return err(readError(circles.error));
    const permissions = await query<{ circle_id: string; category: CircleKind; can_write: boolean }>(
      'consent_circle_permissions',
      'circle_id, category, can_write',
    );
    if (!permissions.ok) return err(readError(permissions.error));
    // Row-level security shows a dependent profile to its guardian only.
    const guarded = await query<{ id: string }>('identity_dependent_profiles', 'id');
    if (!guarded.ok) return err(readError(guarded.error));
    const mine = new Set(guarded.value.map((p) => p.id));
    return ok(
      circles.value.flatMap((circle) => {
        const member = members.value.find((m) => m.circle_id === circle.id);
        if (!member) return [];
        return [
          {
            id: circle.id as Uuid,
            profileId: circle.subject_profile_id as Uuid,
            myRole: member.role,
            isGuardian: mine.has(circle.subject_profile_id),
            permissions: permissions.value
              .filter((p) => p.circle_id === circle.id)
              .map((p) => ({ category: p.category, canWrite: p.can_write })),
          },
        ];
      }),
    );
  },
  async listEvents({ profileId, accountId }) {
    const rows = await query<EventRow>(
      'consent_circle_events',
      'id, kind, occurred_at, actor_id, recorded_role',
      { subject_profile_id: profileId },
      undefined,
      { column: 'occurred_at', ascending: false },
      { from: 0, size: CIRCLE_EVENTS_MAX },
    );
    if (!rows.ok) return err(readError(rows.error));
    return ok(
      rows.value.map((r) => ({
        id: r.id as Uuid,
        kind: r.kind,
        occurredAt: r.occurred_at as Instant,
        recordedRole: r.recorded_role,
        recordedByMe: r.actor_id === accountId,
      })),
    );
  },
  async roster({ circleId }) {
    const outcome = await callFunction('consent_circle_roster', { p_circle_id: circleId });
    if (outcome.kind !== 'answer') return err(readError(outcome));
    const body = outcome.body as { ok: true; value: CircleRoster } | { ok: false; error: { kind: string } };
    if (body.ok) return ok(body.value);
    // A definite refusal keeps its kind; anything else is unconfirmed.
    if (body.error.kind === 'not_found') return err({ kind: 'not_found' });
    return err({ kind: body.error.kind === 'unauthenticated' ? 'unauthenticated' : 'unconfirmed' });
  },
  removeMember({ circleId, memberId }, opts) {
    const args = { p_circle_id: circleId, p_member_id: memberId };
    return retryCommand<unknown, CircleError>('consent_remove_circle_member', args, opts.operationId);
  },
  cancelInvitation({ invitationId }, opts) {
    const args = { p_invitation_id: invitationId };
    return retryCommand<unknown, CircleError>('consent_cancel_circle_invitation', args, opts.operationId);
  },
  leaveCircle({ circleId }, opts) {
    return retryCommand<unknown, CircleError>('consent_leave_circle', { p_circle_id: circleId }, opts.operationId);
  },
  deleteEvent({ eventId }, opts) {
    return retryCommand<unknown, CircleError>('consent_delete_event', { p_event_id: eventId }, opts.operationId);
  },
  deleteCircle({ circleId }, opts) {
    return retryCommand<unknown, CircleError>('consent_delete_circle', { p_circle_id: circleId }, opts.operationId);
  },
  createCircle({ role }, opts) {
    return runCommand<{ circleId: Uuid }, CircleError>('consent_create_circle', { p_role: role }, opts);
  },
  inviteMember({ circleId, role, permissions }, opts) {
    // It widens access, so it is never resent on its own: no device record.
    return retryCommand<{ code?: string }, CircleError>(
      'consent_invite_member',
      { p_circle_id: circleId, p_role: role, p_permissions: permissions },
      opts.operationId,
    );
  },
  acceptInvitation({ code }, opts) {
    // The code stays out of the device store.
    return retryCommand<{ circleId: Uuid }, CircleError>(
      'consent_accept_circle_invitation',
      { p_code: code },
      opts.operationId,
    );
  },
  logEvent({ circleId, kind, occurredAt }, opts) {
    return runCommand<unknown, CircleError>(
      'feeding_log_event',
      { p_circle_id: circleId, p_kind: kind, p_occurred_at: occurredAt },
      opts,
    );
  },
};
