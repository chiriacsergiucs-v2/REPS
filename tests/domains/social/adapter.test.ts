// The social reads with the backend door faked: a definite refusal keeps its kind, anything else is unconfirmed.
import { beforeEach, describe, expect, test, vi } from 'vitest';

const door = vi.hoisted(() => ({ callFunction: vi.fn() }));
vi.mock('@reps/backend', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@reps/backend')>()),
  callFunction: door.callFunction,
}));

const { socialData } = await import('@reps/domain-social');

beforeEach(() => door.callFunction.mockReset());

describe('socialData reads', () => {
  test.each([
    [{ kind: 'not_found' }, { kind: 'not_found' }],
    [{ kind: 'unauthenticated' }, { kind: 'unauthenticated' }],
    [
      { kind: 'invalid', field: 'x', code: 'y' },
      { kind: 'invalid', field: 'x', code: 'y' },
    ],
    [{ kind: 'other' }, { kind: 'unconfirmed' }],
  ])('overview and getGroup refusing %j answer %j', async (error, expected) => {
    door.callFunction.mockResolvedValue({ kind: 'answer', body: { ok: false, error } });
    expect(await socialData.overview()).toEqual({ ok: false, error: expected });
    expect(await socialData.getGroup({ groupId: 'g' })).toEqual({ ok: false, error: expected });
  });

  test('a value is returned and offline stays offline', async () => {
    door.callFunction.mockResolvedValue({ kind: 'answer', body: { ok: true, value: { friends: [] } } });
    expect(await socialData.overview()).toEqual({ ok: true, value: { friends: [] } });
    door.callFunction.mockResolvedValue({ kind: 'offline' });
    expect(await socialData.overview()).toEqual({ ok: false, error: { kind: 'offline' } });
  });
});
