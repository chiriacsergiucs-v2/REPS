// Commands (WP-025; C-PL-01, C-PL-02, C-PL-04; ADR-010, D-317, D-427, D-437) over a fake IndexedDB (M-idb) and a fake
// transport (M-net). T-244 (BR-019, D-427): a command left unconfirmed survives a reload; at launch its stored
// operation id is resent and the server keeps one record.
import { IDBFactory } from 'fake-indexeddb';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { RpcOutcome } from '@reps/backend';
import {
  mapSqlState,
  newOperationId,
  resendPendingCommands,
  retryCommand,
  runCommand,
  setCommandLog,
  type CommandLog,
  type Send,
} from '@reps/backend';
import { pendingCommands } from '@reps/device';
import { closeDeviceStore } from '../../../apps/web/src/platform/device-store/index.ts';
import type { AccountId, OperationId } from '@reps/shared/ids';
import type { Instant } from '@reps/shared/time';

const A = 'aaaaaaaa-0000-4000-8000-000000000001' as AccountId;
const MARKER = 'REPS-MARKER-0244';
const now = () => '2026-12-08T10:00:00.000Z' as Instant;

/**
 * An idempotent server (BR-019): one stored result per operation id; the same id with another payload is a conflict.
 * `dropAcks` answers `unconfirmed` after committing, as a lost acknowledgement does.
 */
function fakeServer() {
  const records = new Map<string, { payload: string; result: unknown }>();
  const state = { dropAcks: 0, calls: [] as string[] };
  const send: Send = async (name, args) => {
    const { p_operation_id: id, ...payload } = args;
    state.calls.push(String(id));
    const key = String(id);
    const text = JSON.stringify(payload);
    const prior = records.get(key);
    let body: unknown;
    if (prior) body = prior.payload === text ? prior.result : { ok: false, error: { kind: 'operation_conflict' } };
    else {
      body = { ok: true, value: { name, displayName: payload.p_display_name } };
      records.set(key, { payload: text, result: body });
    }
    if (state.dropAcks > 0) {
      state.dropAcks -= 1;
      return { kind: 'unconfirmed' };
    }
    return { kind: 'answer', body };
  };
  return { send, records, state };
}

const opts = (operationId: OperationId, send: Send) => ({ operationId, accountId: A, send, now });

let logged: Parameters<CommandLog>[0][];
let restoreLog: CommandLog;
beforeEach(() => {
  Object.defineProperty(globalThis, 'indexedDB', { configurable: true, value: new IDBFactory() });
  logged = [];
  restoreLog = setCommandLog((entry) => logged.push(entry));
});
afterEach(async () => {
  setCommandLog(restoreLog);
  await closeDeviceStore();
  vi.restoreAllMocks();
});

describe('C-PL-02 newOperationId', () => {
  test('C-PL-02 one random UUID per intended action', () => {
    const a = newOperationId();
    const b = newOperationId();
    expect(a).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(a).not.toBe(b);
  });
});

describe('C-PL-01 runCommand', () => {
  test('C-PL-01 a confirmed answer returns the stored value and removes the pending record', async () => {
    const server = fakeServer();
    const id = newOperationId();
    const result = await runCommand('identity_update_display_name', { p_display_name: 'Ana' }, opts(id, server.send));
    expect(result).toEqual({ ok: true, value: { name: 'identity_update_display_name', displayName: 'Ana' } });
    expect(server.state.calls).toEqual([id]);
    expect(await pendingCommands.list(A)).toEqual({ ok: true, value: [] });
  });

  test('C-PL-01 offline is refused before sending and stores nothing (D-317)', async () => {
    const online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    const server = fakeServer();
    const result = await runCommand('identity_update_display_name', {}, opts(newOperationId(), server.send));
    expect(result).toEqual({ ok: false, error: { kind: 'offline' } });
    expect(server.state.calls).toEqual([]);
    expect(await pendingCommands.list(A)).toEqual({ ok: true, value: [] });
    online.mockRestore();
  });

  test('C-PL-01 no acknowledgement answers unconfirmed and keeps the pending record for Retry (D-317)', async () => {
    const server = fakeServer();
    server.state.dropAcks = 1;
    const id = newOperationId();
    const input = { p_display_name: 'Ana' };
    expect(await runCommand('identity_update_display_name', input, opts(id, server.send))).toEqual({
      ok: false,
      error: { kind: 'unconfirmed' },
    });
    const listed = await pendingCommands.list(A);
    expect(listed.ok && listed.value.map((c) => [c.operationId, c.name, c.input])).toEqual([
      [id, 'identity_update_display_name', input],
    ]);
    const retried = await retryCommand('identity_update_display_name', input, id, server.send);
    expect(retried.ok).toBe(true);
    expect(server.records.size).toBe(1);
    expect(await pendingCommands.list(A)).toEqual({ ok: true, value: [] });
  });

  test('C-PL-01 a server error passes through unchanged and is definitive', async () => {
    const send: Send = async () => ({ kind: 'answer', body: { ok: false, error: { kind: 'denied' } } });
    expect(await runCommand('identity_update_display_name', {}, opts(newOperationId(), send))).toEqual({
      ok: false,
      error: { kind: 'denied' },
    });
    expect(await pendingCommands.list(A)).toEqual({ ok: true, value: [] });
  });

  test('C-PL-01 unauthenticated keeps the pending record (resent after the next sign-in)', async () => {
    const send: Send = async () => ({ kind: 'unauthenticated' });
    const id = newOperationId();
    expect(await runCommand('identity_update_display_name', {}, opts(id, send))).toEqual({
      ok: false,
      error: { kind: 'unauthenticated' },
    });
    const listed = await pendingCommands.list(A);
    expect(listed.ok && listed.value.map((c) => c.operationId)).toEqual([id]);
  });

  test('C-PL-04 when the device cannot record the command it is not sent', async () => {
    Object.defineProperty(globalThis, 'indexedDB', { configurable: true, value: undefined });
    await closeDeviceStore();
    const server = fakeServer();
    expect(await runCommand('identity_update_display_name', {}, opts(newOperationId(), server.send))).toEqual({
      ok: false,
      error: { kind: 'storage_unavailable' },
    });
    expect(server.state.calls).toEqual([]);
  });
});

describe('D-437 SQLSTATE map', () => {
  test.each(['22P02', '22007', '22008', '23502', '23514'])('D-437 %s maps to invalid with no log entry', (code) => {
    expect(mapSqlState('identity_update_display_name', code)).toEqual({ kind: 'invalid', field: 'unknown', code });
    expect(logged).toEqual([]);
  });

  test('D-437 23505 maps to operation_conflict', () => {
    expect(mapSqlState('identity_update_display_name', '23505')).toEqual({ kind: 'operation_conflict' });
  });

  test.each(['08006', '40001', '53300', '57014', '58030'])(
    'D-437 %s is unconfirmed, keeps the pending record and is resent with the same id',
    async (sqlstate) => {
      const refused: Send = async () => ({ kind: 'sql_error', sqlstate });
      const id = newOperationId();
      const input = { p_display_name: 'Ana' };
      const unconfirmed = { ok: false, error: { kind: 'unconfirmed' } };
      expect(await runCommand('identity_update_display_name', input, opts(id, refused))).toEqual(unconfirmed);
      expect(await retryCommand('identity_update_display_name', input, id, refused)).toEqual(unconfirmed);
      expect(logged).toEqual([]);
      const listed = await pendingCommands.list(A);
      expect(listed.ok && listed.value.map((c) => c.operationId)).toEqual([id]);
      const server = fakeServer();
      const report = await resendPendingCommands(A, server.send);
      expect(report.ok && [report.value.answered, report.value.stillPending]).toEqual([1, 0]);
      expect(server.state.calls).toEqual([id]);
      expect(await pendingCommands.list(A)).toEqual({ ok: true, value: [] });
    },
  );

  test('D-437 any other SQLSTATE maps to invalid with a payload-free log entry (QG-05)', async () => {
    const send: Send = async (): Promise<RpcOutcome> => ({ kind: 'sql_error', sqlstate: '42883' });
    const result = await runCommand(
      'identity_update_display_name',
      { p_display_name: MARKER },
      opts(newOperationId(), send),
    );
    expect(result).toEqual({ ok: false, error: { kind: 'invalid', field: 'unknown', code: '42883' } });
    expect(logged).toEqual([{ command: 'identity_update_display_name', sqlstate: '42883' }]);
    expect(JSON.stringify(logged)).not.toContain(MARKER);
    expect(await pendingCommands.list(A)).toEqual({ ok: true, value: [] });
  });
});

describe('T-244 pending commands survive a reload', () => {
  test('T-244 an unconfirmed command is resent at launch with its stored operation id and one record exists', async () => {
    const server = fakeServer();
    server.state.dropAcks = 1; // the server committed; the acknowledgement was lost
    const id = newOperationId();
    const first = await runCommand('identity_update_display_name', { p_display_name: 'Ana' }, opts(id, server.send));
    expect(first).toEqual({ ok: false, error: { kind: 'unconfirmed' } });

    // Reload: the connection and every in-memory value are gone; only the device store remains.
    await closeDeviceStore();
    vi.resetModules();
    // A relaunch is a fresh module graph; as main.tsx does at launch, hand it the browser implementations first.
    const { setupPlatform } = await import('../../../apps/web/src/platform/setup.ts');
    setupPlatform();
    const relaunched = await import('@reps/backend');
    const report = await relaunched.resendPendingCommands(A, server.send);

    expect(report).toEqual({
      ok: true,
      value: {
        resent: 1,
        answered: 1,
        stillPending: 0,
        answers: [
          {
            name: 'identity_update_display_name',
            operationId: id,
            result: { ok: true, value: { name: 'identity_update_display_name', displayName: 'Ana' } },
          },
        ],
      },
    });
    expect(server.state.calls).toEqual([id, id]);
    expect(server.records.size).toBe(1);
    expect(await pendingCommands.list(A)).toEqual({ ok: true, value: [] });
    const again = await resendPendingCommands(A, server.send);
    expect(again).toEqual({ ok: true, value: { resent: 0, answered: 0, stillPending: 0, answers: [] } });
    expect(server.records.size).toBe(1);
  });

  test('T-244 a resend that is still unanswered keeps the record for the next launch', async () => {
    const server = fakeServer();
    server.state.dropAcks = 2;
    const id = newOperationId();
    await runCommand('identity_update_display_name', { p_display_name: 'Ana' }, opts(id, server.send));
    await closeDeviceStore();
    expect(await resendPendingCommands(A, server.send)).toEqual({
      ok: true,
      value: { resent: 1, answered: 0, stillPending: 1, answers: [] },
    });
    const listed = await pendingCommands.list(A);
    expect(listed.ok && listed.value.map((c) => c.operationId)).toEqual([id]);
    expect(server.records.size).toBe(1);
  });
});

describe('stored delete all (ADR-010 revision 2027-01-01)', () => {
  test('one stored by an older build is removed without being sent (QG-15)', async () => {
    const server = fakeServer();
    await pendingCommands.put({
      accountId: A,
      operationId: newOperationId(),
      name: 'food_delete_meal_plans',
      input: {},
      createdAt: now(),
    });
    const done = await resendPendingCommands(A, server.send);
    expect(done.ok && done.value.resent).toBe(0);
    expect(server.state.calls).toEqual([]);
    expect(await pendingCommands.list(A)).toEqual({ ok: true, value: [] });
  });
});
