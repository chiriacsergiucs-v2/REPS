// The discovery adapter with the backend door faked (Task 498): what is read, how a missing profile answers, and what
// the publish command sends.
import { beforeEach, describe, expect, test, vi } from 'vitest';
import type { AccountId, OperationId, Uuid } from '@reps/shared/ids';

const door = vi.hoisted(() => ({ query: vi.fn(), retryCommand: vi.fn(), runCommand: vi.fn() }));
vi.mock('@reps/backend', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@reps/backend')>()),
  ...door,
}));

const { discoveryData } = await import('@reps/domain-discovery');

const A = 'aa000000-0000-4000-8000-000000000001' as AccountId;
const P = 'bb000000-0000-4000-8000-000000000002' as Uuid;
const text = { name: 'Alex', description: 'Despre', services: '', conditions: '', availability: 'Luni' };
const row = { profile_id: P, ...text };

beforeEach(() => {
  door.query.mockReset();
  door.retryCommand.mockReset();
  door.runCommand.mockReset();
});

describe('discoveryData', () => {
  test('the own profile is read by account; none is null', async () => {
    door.query.mockResolvedValue({
      ok: true,
      value: [{ ...row, published: true, revision: 3, updated_at: '2026-12-30T10:00:00Z' }],
    });
    expect(await discoveryData.getOwnProfile({ accountId: A })).toEqual({
      ok: true,
      value: { ...text, profileId: P, published: true, revision: 3, updatedAt: '2026-12-30T10:00:00Z' },
    });
    expect(door.query.mock.calls[0]?.[0]).toBe('discovery_trainer_profiles');
    expect(door.query.mock.calls[0]?.[2]).toEqual({ account_id: A });
    door.query.mockResolvedValue({ ok: true, value: [] });
    expect(await discoveryData.getOwnProfile({ accountId: A })).toEqual({ ok: true, value: null });
  });

  test('a published profile is read through the view only; none is not_found', async () => {
    door.query.mockResolvedValue({ ok: true, value: [row] });
    expect(await discoveryData.getPublishedProfile({ profileId: P })).toEqual({
      ok: true,
      value: { ...text, profileId: P },
    });
    expect(door.query.mock.calls[0]?.[0]).toBe('discovery_published_profiles');
    expect(door.query.mock.calls[0]?.[2]).toEqual({ profile_id: P });
    door.query.mockResolvedValue({ ok: true, value: [] });
    expect(await discoveryData.getPublishedProfile({ profileId: P })).toEqual({
      ok: false,
      error: { kind: 'not_found' },
    });
  });

  test.each([
    [{ kind: 'offline' }, { kind: 'offline' }],
    [{ kind: 'unauthenticated' }, { kind: 'unauthenticated' }],
    [{ kind: 'sql_error', sqlstate: '42501' }, { kind: 'unconfirmed' }],
  ])('a failed read %j answers %j', async (fault, error) => {
    door.query.mockResolvedValue({ ok: false, error: fault });
    expect(await discoveryData.getOwnProfile({ accountId: A })).toEqual({ ok: false, error });
    expect(await discoveryData.getPublishedProfile({ profileId: P })).toEqual({ ok: false, error });
  });

  test('publishing sends every text, the flag and the base, and keeps no device record', async () => {
    const stale = { ok: false, error: { kind: 'stale_revision', currentRevision: 4, current: null } };
    door.retryCommand.mockResolvedValue(stale);
    const operationId = 'cc000000-0000-4000-8000-000000000003' as OperationId;
    const input = { text, published: true, baseRevision: null };
    expect(await discoveryData.publishProfile(input, { operationId, accountId: A })).toEqual(stale);
    expect(door.retryCommand).toHaveBeenCalledWith(
      'discovery_publish_profile',
      {
        p_name: 'Alex',
        p_description: 'Despre',
        p_services: '',
        p_conditions: '',
        p_availability: 'Luni',
        p_published: true,
        p_base_revision: null,
      },
      operationId,
    );
    expect(door.runCommand).not.toHaveBeenCalled();
  });
});
