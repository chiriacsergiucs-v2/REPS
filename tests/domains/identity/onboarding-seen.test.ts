// Task 480 (C-ID): the onboarding-seen read and mark, with the backend door faked.
import { beforeEach, describe, expect, test, vi } from 'vitest';
import type { AccountId, OperationId } from '@reps/shared/ids';

const door = vi.hoisted(() => ({ query: vi.fn(), runCommand: vi.fn() }));
vi.mock('@reps/backend', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@reps/backend')>()),
  query: door.query,
  runCommand: door.runCommand,
}));

const { identityData } = await import('@reps/domain-identity');

beforeEach(() => {
  door.query.mockReset();
  door.runCommand.mockReset();
});

describe('identityData onboarding', () => {
  test.each([
    [null, false],
    ['2026-12-01T00:00:00Z', true],
  ])('seen at %j reads %s', async (at, seen) => {
    door.query.mockResolvedValue({ ok: true, value: [{ onboarding_seen_at: at }] });
    expect(await identityData.getOnboardingSeen?.()).toEqual({ ok: true, value: seen });
  });

  test('no profile row is not_found, not a sign-out', async () => {
    door.query.mockResolvedValue({ ok: true, value: [] });
    expect(await identityData.getOnboardingSeen?.()).toEqual({ ok: false, error: { kind: 'not_found' } });
  });

  test('the mark is the idempotent command with no input', async () => {
    door.runCommand.mockResolvedValue({ ok: true, value: {} });
    const opts = { operationId: 'op' as OperationId, accountId: 'acc' as AccountId };
    await identityData.markOnboardingSeen?.(opts);
    expect(door.runCommand).toHaveBeenCalledWith('identity_mark_onboarding_seen', {}, opts);
  });
});
