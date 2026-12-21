// Task 87 (C-ST-30..C-ST-33; T-176, T-244, T-021): backendActivityServer and toActivity over a fake `send` and a fake
// door. A write is one command with `p_operation_id`; a retry resends the same id and input; an answer that never
// arrived is `unconfirmed` and an offline device `offline`, never `ok`; the distance text becomes a canonical decimal.
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { configureBackend, resetBackendForTests, type RpcOutcome, type Send } from '@reps/backend';
import { pendingCommands, type PendingCommand } from '@reps/device';
import { backendActivityServer, toActivity } from '../../../packages/domain-strength/src/data/activity.ts';
import type { ActivityEntry, ActivityInput } from '@reps/domain-strength/model';
import type { Decimal } from '@reps/shared/decimal';
import type { AccountId, OperationId, Uuid } from '@reps/shared/ids';
import type { CivilDate, Instant } from '@reps/shared/time';

const door = vi.hoisted(() => ({ callFunction: vi.fn() }));
vi.mock('@reps/backend', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@reps/backend')>()),
  callFunction: door.callFunction,
}));

const ACCOUNT = 'aaaaaaaa-0000-4000-8000-000000000001' as AccountId;
const OP = '0a000000-0000-4000-8000-000000000001' as OperationId;
const ACTIVITY = 'ac000000-0000-4000-8000-000000000001' as Uuid;
const now = () => '2026-12-20T10:00:00.000Z' as Instant;

const input: ActivityInput = {
  activityDate: '2026-12-19' as CivilDate,
  kind: 'Alergare',
  durationSeconds: 1800,
  distanceM: '5000.5' as Decimal,
  steps: null,
  note: null,
};
const raw = (over: Record<string, unknown> = {}) => ({
  id: ACTIVITY,
  clientId: ACCOUNT,
  revision: 1,
  deletedAt: null,
  ...input,
  distanceM: '5000.50',
  ...over,
});

/** An in-memory pending store, as the web app's IndexedDB one would be. */
function memoryPending() {
  const records = new Map<string, PendingCommand>();
  Object.assign(pendingCommands, {
    put: async (c: PendingCommand) => (records.set(c.operationId, c), { ok: true, value: c }),
    remove: async (id: OperationId) => (records.delete(id), { ok: true, value: null }),
    list: async () => ({ ok: true, value: [...records.values()] }),
  });
  return records;
}

type Call = { name: string; args: Record<string, unknown> };
function fakeSend(answer: () => RpcOutcome) {
  const calls: Call[] = [];
  const send: Send = async (name, args) => {
    calls.push({ name, args });
    return answer();
  };
  return { calls, send };
}
const opts = (send: Send) => ({ operationId: OP, accountId: ACCOUNT, send, now }) as never;
const confirmed = (value: unknown): RpcOutcome => ({ kind: 'answer', body: { ok: true, value } });

let records: Map<string, PendingCommand>;
beforeEach(() => {
  records = memoryPending();
  door.callFunction.mockReset();
});
afterEach(() => {
  resetBackendForTests();
  configureBackend({
    settings: { url: '', publishableKey: '', basePath: '/', production: false, clientBuild: 0 },
    sessionStore: { get: () => null, set: () => undefined, remove: () => undefined },
    environment: {
      isOnline: () => true,
      launchLocation: () => null,
      replaceLaunchPath: () => undefined,
      redirectUrl: () => null,
    },
  });
});

describe('Task 87 toActivity', () => {
  test('the distance text becomes a canonical decimal and null stays null', () => {
    expect(toActivity(raw({ distanceM: '5000.50' }) as never).distanceM).toBe('5000.5');
    expect(toActivity(raw({ distanceM: '90.00' }) as never).distanceM).toBe('90');
    expect(toActivity(raw({ distanceM: '7' }) as never).distanceM).toBe('7');
    expect(toActivity(raw({ distanceM: null }) as never).distanceM).toBeNull();
  });

  test('every other field is passed on unchanged', () => {
    const entry: ActivityEntry = toActivity(raw() as never);
    expect(entry).toEqual({ ...raw(), distanceM: '5000.5' });
  });
});

describe('Task 87 C-ST-30..C-ST-32 writes', () => {
  test('T-176 a log sends p_operation_id and p_entry, and a retry with the same id resends the same input', async () => {
    const server = fakeSend(() => confirmed(raw()));
    const first = await backendActivityServer.logActivity(input, opts(server.send));
    const retry = await backendActivityServer.logActivity(input, opts(server.send));
    expect(first).toEqual({ ok: true, value: { ...raw(), distanceM: '5000.5' } });
    expect(retry).toEqual(first);
    expect(server.calls.map((c) => c.name)).toEqual(['strength_log_activity', 'strength_log_activity']);
    expect(server.calls[0]?.args).toEqual({ p_entry: input, p_operation_id: OP });
    expect(server.calls[1]?.args).toEqual(server.calls[0]?.args);
  });

  test('a revise sends the activity id, the base revision, the entry and the operation id', async () => {
    const server = fakeSend(() => confirmed(raw({ revision: 2 })));
    const result = await backendActivityServer.reviseActivity(
      { activityId: ACTIVITY, baseRevision: 1, entry: input },
      opts(server.send),
    );
    expect(result.ok && result.value.revision).toBe(2);
    expect(server.calls).toEqual([
      {
        name: 'strength_revise_activity',
        args: { p_activity_id: ACTIVITY, p_base_revision: 1, p_entry: input, p_operation_id: OP },
      },
    ]);
  });

  test('a delete and an Undo send p_deleted true and false with the operation id', async () => {
    const server = fakeSend(() => confirmed(raw({ deletedAt: '2026-12-20T10:00:00.000Z' })));
    await backendActivityServer.setActivityDeleted(
      { activityId: ACTIVITY, baseRevision: 1, deleted: true },
      opts(server.send),
    );
    await backendActivityServer.setActivityDeleted(
      { activityId: ACTIVITY, baseRevision: 2, deleted: false },
      opts(server.send),
    );
    expect(server.calls).toEqual([
      {
        name: 'strength_set_activity_deleted',
        args: { p_activity_id: ACTIVITY, p_base_revision: 1, p_deleted: true, p_operation_id: OP },
      },
      {
        name: 'strength_set_activity_deleted',
        args: { p_activity_id: ACTIVITY, p_base_revision: 2, p_deleted: false, p_operation_id: OP },
      },
    ]);
  });

  test('T-021 no owner id is sent: the arguments hold only the command input and the operation id', async () => {
    const server = fakeSend(() => confirmed(raw()));
    await backendActivityServer.logActivity(input, opts(server.send));
    await backendActivityServer.reviseActivity(
      { activityId: ACTIVITY, baseRevision: 1, entry: input },
      opts(server.send),
    );
    await backendActivityServer.setActivityDeleted(
      { activityId: ACTIVITY, baseRevision: 1, deleted: true },
      opts(server.send),
    );
    for (const { args } of server.calls) {
      expect(Object.keys(args).filter((k) => /owner|client|account|user/i.test(k))).toEqual([]);
      expect(JSON.stringify(args)).not.toContain(ACCOUNT);
    }
  });

  test('T-244 an unreceived answer is unconfirmed, never ok, and the pending record stays for the same id', async () => {
    const server = fakeSend(() => ({ kind: 'unconfirmed' }));
    const result = await backendActivityServer.logActivity(input, opts(server.send));
    expect(result).toEqual({ ok: false, error: { kind: 'unconfirmed' } });
    expect([...records.keys()]).toEqual([OP]);
  });

  test('T-244 an offline device is offline, never ok, and nothing is sent', async () => {
    configureBackend({
      settings: { url: '', publishableKey: '', basePath: '/', production: false, clientBuild: 0 },
      sessionStore: { get: () => null, set: () => undefined, remove: () => undefined },
      environment: {
        isOnline: () => false,
        launchLocation: () => null,
        replaceLaunchPath: () => undefined,
        redirectUrl: () => null,
      },
    });
    const server = fakeSend(() => confirmed(raw()));
    const result = await backendActivityServer.logActivity(input, opts(server.send));
    expect(result).toEqual({ ok: false, error: { kind: 'offline' } });
    expect(server.calls).toEqual([]);
  });

  test('stale_revision returns the current record', async () => {
    const current = raw({ revision: 3 });
    const server = fakeSend(() => ({
      kind: 'answer',
      body: { ok: false, error: { kind: 'stale_revision', currentRevision: 3, current } },
    }));
    const result = await backendActivityServer.reviseActivity(
      { activityId: ACTIVITY, baseRevision: 1, entry: input },
      opts(server.send),
    );
    expect(result).toEqual({ ok: false, error: { kind: 'stale_revision', currentRevision: 3, current } });
  });
});

describe('Task 87 C-ST-33 listActivities', () => {
  test('passes p_from and p_to only and maps the rows with canonical distances', async () => {
    door.callFunction.mockResolvedValue({ kind: 'answer', body: [raw(), raw({ distanceM: null })] });
    const result = await backendActivityServer.listActivities('2026-12-01' as CivilDate, '2026-12-31' as CivilDate);
    expect(door.callFunction).toHaveBeenCalledWith('strength_list_activities', {
      p_from: '2026-12-01',
      p_to: '2026-12-31',
    });
    expect(result.ok && result.value.map((e) => e.distanceM)).toEqual(['5000.5', null]);
  });

  test.each([
    ['offline', { kind: 'offline' }, { kind: 'offline' }],
    ['unconfirmed', { kind: 'unconfirmed' }, { kind: 'unconfirmed' }],
    ['unauthenticated', { kind: 'unauthenticated' }, { kind: 'unauthenticated' }],
    ['a database error', { kind: 'sql_error', sqlstate: '42501' }, { kind: 'unconfirmed' }],
  ])('%s is a typed read error', async (_name, outcome, expected) => {
    door.callFunction.mockResolvedValue(outcome);
    expect(await backendActivityServer.listActivities('2026-12-01' as CivilDate, '2026-12-31' as CivilDate)).toEqual({
      ok: false,
      error: expected,
    });
  });
});
