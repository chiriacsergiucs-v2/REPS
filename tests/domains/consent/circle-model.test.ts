// Task 390 (Care Circle model and data adapter) and the membership endings of Task 391, with the backend door faked:
// invalid input and a denied action are typed errors, server errors map to message keys, and no value is logged.
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { t } from '@reps/i18n';
import { tCircle } from '@reps/i18n/circle';
import type { Uuid } from '@reps/shared/ids';

const door = vi.hoisted(() => ({ query: vi.fn(), callFunction: vi.fn(), retry: vi.fn(), run: vi.fn() }));
vi.mock('@reps/backend', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@reps/backend')>()),
  query: door.query,
  callFunction: door.callFunction,
  retryCommand: door.retry,
  runCommand: door.run,
}));

const { circleData, circleErrorKey, CIRCLE_KINDS } = await import('@reps/domain-consent');

const C1 = 'cc000000-0000-4000-8000-000000000001' as Uuid;
const C2 = 'cc000000-0000-4000-8000-000000000002' as Uuid;
const ME = 'me' as never;
const opts = { operationId: 'op' as never, accountId: ME };

beforeEach(() => Object.values(door).forEach((f) => f.mockReset()));

describe('circleErrorKey', () => {
  test.each([
    [{ kind: 'double_entry' }, 'circle.error.doubleEntry'],
    [{ kind: 'invitation_invalid' }, 'circle.error.invitationInvalid'],
    [{ kind: 'invitation_expired' }, 'circle.error.invitationExpired'],
    [{ kind: 'already_connected' }, 'circle.error.alreadyMember'],
    [{ kind: 'not_found' }, 'circle.error.notFound'],
    [{ kind: 'offline' }, 'circle.error.offline'],
    [{ kind: 'invalid', field: 'role' }, 'circle.error.role'],
    [{ kind: 'invalid', field: 'permissions' }, 'circle.error.permissions'],
    [{ kind: 'invalid', field: 'occurredAt' }, 'circle.error.occurredAt'],
    [{ kind: 'invalid', field: 'circle' }, 'circle.error.circlesFull'],
    [{ kind: 'invalid', field: 'other' }, 'circle.error.generic'],
    [{ kind: 'unconfirmed' }, 'circle.error.generic'],
  ] as const)('%o maps to %s, a key with a Romanian text', (error, key) => {
    expect(circleErrorKey(error)).toBe(key);
    expect(tCircle(key)).not.toBe(key);
    expect(tCircle(key)).not.toBe('');
  });

  test('a full circle has its own text when joining', () => {
    expect(circleErrorKey({ kind: 'invalid', field: 'circle' }, 'join')).toBe('circle.error.membersFull');
  });

  test('the event kinds are feeding and nappy', () => {
    expect([...CIRCLE_KINDS]).toEqual(['feeding', 'nappy']);
    expect(t('action.cancel')).toBeTruthy();
  });
});

function tables(rows: Record<string, unknown[]>) {
  door.query.mockImplementation(async (table: string) => ({ ok: true, value: rows[table] ?? [] }));
}

describe('circleData reads', () => {
  test('each circle carries my role, my own permissions and whether I am the guardian', async () => {
    tables({
      consent_circle_members: [
        { circle_id: C1, role: 'mama' },
        { circle_id: C2, role: 'bona' },
      ],
      consent_circles: [
        { id: C1, subject_profile_id: 'p1' },
        { id: C2, subject_profile_id: 'p2' },
      ],
      consent_circle_permissions: [
        { circle_id: C1, category: 'feeding', can_write: true },
        { circle_id: C2, category: 'nappy', can_write: false },
      ],
      identity_dependent_profiles: [{ id: 'p1' }],
    });
    const read = await circleData.listCircles();
    expect(read).toEqual({
      ok: true,
      value: [
        {
          id: C1,
          profileId: 'p1',
          myRole: 'mama',
          isGuardian: true,
          permissions: [{ category: 'feeding', canWrite: true }],
        },
        {
          id: C2,
          profileId: 'p2',
          myRole: 'bona',
          isGuardian: false,
          permissions: [{ category: 'nappy', canWrite: false }],
        },
      ],
    });
  });

  test('events are read through the function, which answers whether I recorded each one', async () => {
    const events = [
      { id: '1', kind: 'feeding', occurredAt: '2026-12-01T10:00:00Z', recordedRole: 'bona', recordedByMe: true },
    ];
    door.callFunction.mockResolvedValue({ kind: 'answer', body: { ok: true, value: { events } } });
    expect(await circleData.listEvents({ profileId: C1, accountId: ME })).toEqual({ ok: true, value: events });
    expect(door.callFunction).toHaveBeenCalledWith('consent_circle_events_list', { p_profile_id: C1, p_limit: 100 });
    expect(door.query).not.toHaveBeenCalled();
  });

  test.each([
    ['unauthenticated', 'unauthenticated'],
    ['invalid', 'unconfirmed'],
  ])('an events answer of %s reads as %s', async (kind, expected) => {
    door.callFunction.mockResolvedValue({ kind: 'answer', body: { ok: false, error: { kind } } });
    expect(await circleData.listEvents({ profileId: C1, accountId: ME })).toEqual({
      ok: false,
      error: { kind: expected },
    });
  });

  test('a database fault is not passed on as a SQLSTATE', async () => {
    door.query.mockResolvedValue({ ok: false, error: { kind: 'sql_error', sqlstate: '42501' } });
    expect(await circleData.listCircles()).toEqual({ ok: false, error: { kind: 'unconfirmed' } });
    door.callFunction.mockResolvedValue({ kind: 'answer', body: { ok: false, error: { kind: 'not_found' } } });
    expect((await circleData.roster({ circleId: C1 })).ok).toBe(false);
  });
});

describe('circleData commands', () => {
  test('joining, inviting and ending a membership are never stored for a later resend', async () => {
    await circleData.inviteMember({ circleId: C1, role: 'bona', permissions: [] }, opts);
    await circleData.acceptInvitation({ code: 'abc' }, opts);
    await circleData.removeMember({ circleId: C1, memberId: C2 }, opts);
    await circleData.cancelInvitation({ invitationId: C2 }, opts);
    await circleData.leaveCircle({ circleId: C1 }, opts);
    expect(door.retry.mock.calls.map((c) => c.slice(0, 3))).toEqual([
      ['consent_invite_member', { p_circle_id: C1, p_role: 'bona', p_permissions: [] }, 'op'],
      ['consent_accept_circle_invitation', { p_code: 'abc' }, 'op'],
      ['consent_remove_circle_member', { p_circle_id: C1, p_member_id: C2 }, 'op'],
      ['consent_cancel_circle_invitation', { p_invitation_id: C2 }, 'op'],
      ['consent_leave_circle', { p_circle_id: C1 }, 'op'],
    ]);
    expect(door.run).not.toHaveBeenCalled();
  });

  test('a saved event and a new circle go through the command layer', async () => {
    const at = '2026-12-01T10:00:00Z' as never;
    await circleData.logEvent({ circleId: C1, kind: 'nappy', occurredAt: at }, opts);
    await circleData.createCircle({ role: 'mama' }, opts);
    expect(door.run.mock.calls.map((c) => c.slice(0, 2))).toEqual([
      ['feeding_log_event', { p_circle_id: C1, p_kind: 'nappy', p_occurred_at: at }],
      ['consent_create_circle', { p_role: 'mama' }],
    ]);
  });
});
