// P1-11: a newer overwriting command removes the older pending record of the same target; creates are all kept.
import { IDBFactory } from 'fake-indexeddb';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { overwrites, resendPendingCommands, runCommand, type Send } from '@reps/backend';
import { pendingCommands } from '@reps/device';
import { closeDeviceStore } from '../../../apps/web/src/platform/device-store/index.ts';
import type { AccountId, OperationId } from '@reps/shared/ids';

const A = 'aaaaaaaa-0000-4000-8000-000000000001' as AccountId;
const lost: Send = async () => ({ kind: 'unconfirmed' });
let tick = 0;
const run = (id: string, target?: string) =>
  runCommand(
    'food_save_entry',
    { p_id: id },
    {
      operationId: id as OperationId,
      accountId: A,
      send: lost,
      now: () => `2026-12-08T10:00:0${tick++}.000Z` as never,
      ...(target === undefined ? {} : { overwrites: target }),
    },
  );
const sent = async () => {
  const ids: string[] = [];
  await resendPendingCommands(A, async (_name, args) => {
    ids.push(String(args.p_operation_id));
    return { kind: 'unconfirmed' };
  });
  return ids.sort();
};

beforeEach(() => {
  Object.defineProperty(globalThis, 'indexedDB', { configurable: true, value: new IDBFactory() });
});
afterEach(async () => {
  await closeDeviceStore();
});

describe('P1-11 overwrites', () => {
  test('only the newer save of one target is resent', async () => {
    await run('goal-1', overwrites('goal'));
    await run('other', overwrites('water'));
    await run('goal-2', overwrites('goal'));
    expect(await sent()).toEqual(['goal-2', 'other']);
    expect((await pendingCommands.list(A)).ok).toBe(true);
  });

  test('two unconfirmed creates are both resent', async () => {
    await run('new-1');
    await run('new-2');
    expect(await sent()).toEqual(['new-1', 'new-2']);
  });
});

describe('a send that answers offline', () => {
  const offline: Send = async () => ({ kind: 'offline' });
  const attempt = (id: string, send: Send, target?: string) =>
    runCommand(
      'food_save_entry',
      { p_id: id },
      {
        operationId: id as OperationId,
        accountId: A,
        send,
        ...(target === undefined ? {} : { overwrites: target }),
      },
    );
  const kept = async () => {
    const listed = await pendingCommands.list(A);
    return listed.ok ? listed.value.map((c) => c.operationId).sort() : [];
  };

  test('a first send keeps no record and restores what it superseded', async () => {
    await run('goal-1', overwrites('goal'));
    const result = await attempt('goal-2', offline, overwrites('goal'));
    expect(result).toMatchObject({ ok: false, error: { kind: 'offline' } });
    expect(await kept()).toEqual(['goal-1']);
  });

  test('a retry of an id that may have reached the server keeps its record', async () => {
    await run('new-1');
    await attempt('new-1', offline);
    expect(await kept()).toEqual(['new-1']);
  });
});
