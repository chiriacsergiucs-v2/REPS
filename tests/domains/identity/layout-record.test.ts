// Task 758 (C-ID-13, C-ID-14): identityData.getDashboardLayout and setDashboardLayout with layout-record.ts. A malformed
// server layout answers invalid `layout`, a stale answer's `current` is checked the same way, an empty answer is ok(null).
import { beforeEach, describe, expect, test, vi } from 'vitest';
import type { RpcOutcome, Send } from '@reps/backend';
import { pendingCommands, type PendingCommand } from '@reps/device';
import type { AccountId, OperationId } from '@reps/shared/ids';
import type { Instant } from '@reps/shared/time';

const door = vi.hoisted(() => ({ callFunction: vi.fn() }));
vi.mock('@reps/backend', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@reps/backend')>()),
  callFunction: door.callFunction,
}));

const { identityData } = await import('@reps/domain-identity/data');
const { toLayoutRecord } = await import('../../../packages/domain-identity/src/data/layout-record.ts');

const ACCOUNT = 'aaaaaaaa-0000-4000-8000-000000000001' as AccountId;
const OP = '0a000000-0000-4000-8000-000000000001' as OperationId;
const now = () => '2026-12-20T10:00:00.000Z' as Instant;
const layout = {
  version: 1,
  surface: 'client_home',
  widgets: [{ id: 'a', type: 'workout_start', size: 'M', config: {} }],
};
const record = (over: Record<string, unknown> = {}) => ({
  surface: 'client_home',
  layout,
  revision: 3,
  updatedAt: '2026-12-20T09:00:00.000Z',
  ...over,
});
const answer = (body: unknown): RpcOutcome => ({ kind: 'answer', body });
const sendOf =
  (outcome: RpcOutcome): Send =>
  async () =>
    outcome;
const opts = (send: Send) => ({ operationId: OP, accountId: ACCOUNT, send, now }) as never;
const SHAPE = { ok: false, error: { kind: 'invalid', field: 'layout', code: 'shape' } };

/** An in-memory pending store, as the web app's IndexedDB one would be. */
function memoryPending() {
  const records = new Map<string, PendingCommand>();
  Object.assign(pendingCommands, {
    put: async (c: PendingCommand) => (records.set(c.operationId, c), { ok: true, value: c }),
    remove: async (id: OperationId) => (records.delete(id), { ok: true, value: null }),
    list: async () => ({ ok: true, value: [...records.values()] }),
  });
}

beforeEach(() => {
  door.callFunction.mockReset();
  memoryPending();
});

describe('toLayoutRecord', () => {
  test('a well-formed record is returned', () => {
    expect(toLayoutRecord(record())).toEqual({
      ok: true,
      value: { surface: 'client_home', layout, revision: 3, updatedAt: '2026-12-20T09:00:00.000Z' },
    });
  });

  test.each([
    ['null', null],
    ['a string', 'x'],
    ['an empty object', {}],
    ['a layout that is not an object', record({ layout: 'x' })],
    ['a layout with the wrong version', record({ layout: { ...layout, version: 2 } })],
    ['a layout without widgets', record({ layout: { version: 1, surface: 'client_home' } })],
  ])('a malformed record (%s) is invalid layout', (_name, raw) => {
    const result = toLayoutRecord(raw);
    expect(result.ok).toBe(false);
    expect(!result.ok && result.error).toMatchObject({ kind: 'invalid', field: 'layout' });
  });

  test('a revision that is not a number or an unknown surface is invalid layout shape', () => {
    expect(toLayoutRecord(record({ revision: '3' }))).toEqual(SHAPE);
    expect(toLayoutRecord(record({ surface: 'admin_home' }))).toEqual(SHAPE);
    expect(toLayoutRecord(record({ surface: undefined }))).toEqual(SHAPE);
  });
});

describe('getDashboardLayout', () => {
  test('an empty answer (null or missing value) is ok(null)', async () => {
    door.callFunction.mockResolvedValueOnce(answer({ ok: true, value: null }));
    expect(await identityData.getDashboardLayout({ surface: 'client_home' })).toEqual({ ok: true, value: null });
    door.callFunction.mockResolvedValueOnce(answer({ ok: true }));
    expect(await identityData.getDashboardLayout({ surface: 'client_home' })).toEqual({ ok: true, value: null });
    expect(door.callFunction).toHaveBeenCalledWith('identity_get_dashboard_layout', { p_surface: 'client_home' });
  });

  test('a stored record is returned', async () => {
    door.callFunction.mockResolvedValue(answer({ ok: true, value: record() }));
    const result = await identityData.getDashboardLayout({ surface: 'client_home' });
    expect(result.ok && result.value?.revision).toBe(3);
  });

  test('a malformed server layout answers invalid layout', async () => {
    door.callFunction.mockResolvedValue(answer({ ok: true, value: record({ layout: { version: 9 } }) }));
    const result = await identityData.getDashboardLayout({ surface: 'client_home' });
    expect(!result.ok && result.error).toMatchObject({ kind: 'invalid', field: 'layout' });
  });

  test('an offline or unconfirmed door and a refusal are typed errors', async () => {
    door.callFunction.mockResolvedValueOnce({ kind: 'offline' });
    expect(await identityData.getDashboardLayout({ surface: 'client_home' })).toEqual({
      ok: false,
      error: { kind: 'offline' },
    });
    door.callFunction.mockResolvedValueOnce({ kind: 'unconfirmed' });
    expect(await identityData.getDashboardLayout({ surface: 'client_home' })).toEqual({
      ok: false,
      error: { kind: 'unconfirmed' },
    });
    door.callFunction.mockResolvedValueOnce(answer({ ok: false }));
    expect(await identityData.getDashboardLayout({ surface: 'client_home' })).toEqual({
      ok: false,
      error: { kind: 'unauthenticated' },
    });
  });
});

describe('setDashboardLayout', () => {
  const input = { surface: 'client_home' as const, layout: layout as never, baseRevision: 2 };

  test('a saved record is checked and returned', async () => {
    const result = await identityData.setDashboardLayout(
      input,
      opts(sendOf(answer({ ok: true, value: record({ revision: 3 }) }))),
    );
    expect(result.ok && result.value.revision).toBe(3);
  });

  test('a malformed saved record answers invalid layout', async () => {
    const result = await identityData.setDashboardLayout(
      input,
      opts(sendOf(answer({ ok: true, value: record({ layout: 5 }) }))),
    );
    expect(!result.ok && result.error).toMatchObject({ kind: 'invalid', field: 'layout' });
  });

  test('a stale answer carries the checked current record', async () => {
    const stale = answer({ ok: false, error: { kind: 'stale_revision', current: record({ revision: 5 }) } });
    const result = await identityData.setDashboardLayout(input, opts(sendOf(stale)));
    expect(!result.ok && result.error).toMatchObject({
      kind: 'stale_revision',
      current: { revision: 5, surface: 'client_home' },
    });
  });

  test('a stale answer whose current is malformed answers invalid layout', async () => {
    const stale = answer({ ok: false, error: { kind: 'stale_revision', current: { revision: 5, layout: null } } });
    const result = await identityData.setDashboardLayout(input, opts(sendOf(stale)));
    expect(!result.ok && result.error).toMatchObject({ kind: 'invalid', field: 'layout' });
  });

  test('a refusal other than stale is returned as is', async () => {
    const refused = answer({ ok: false, error: { kind: 'invalid', field: 'layout', code: 'unknown_type' } });
    const result = await identityData.setDashboardLayout(input, opts(sendOf(refused)));
    expect(!result.ok && result.error).toMatchObject({ kind: 'invalid', field: 'layout', code: 'unknown_type' });
  });
});
