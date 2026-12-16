// G-010 (D-451, C-PL-01, ADR-010, BR-019): a command sent and never answered ends after 30 seconds as `Unconfirmed`,
// the send is aborted, and the pending record stays so Retry and the next launch resend the same operation id.
import { IDBFactory } from 'fake-indexeddb';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { newOperationId, retryCommand, runCommand, type Send } from '../../../apps/web/src/platform/commands/index.ts';
import { closeDeviceStore, pendingCommands } from '../../../apps/web/src/platform/device-store/index.ts';
import type { AccountId } from '../../../apps/web/src/shared/ids.ts';
import type { Instant } from '../../../apps/web/src/shared/time.ts';

const A = 'aaaaaaaa-0000-4000-8000-000000000001' as AccountId;
const now = () => '2026-12-08T10:00:00.000Z' as Instant;

beforeEach(() => {
  Object.defineProperty(globalThis, 'indexedDB', { configurable: true, value: new IDBFactory() });
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
});
afterEach(async () => {
  vi.useRealTimers();
  await closeDeviceStore();
});

describe('G-010 command timeout', () => {
  test('a send that never answers is unconfirmed after 30 s, aborted, and stays pending', async () => {
    let signal: AbortSignal | undefined;
    let started: () => void = () => undefined;
    const sent = new Promise<void>((resolve) => (started = resolve));
    const send: Send = (_name, _args, s) => {
      signal = s;
      started();
      return new Promise(() => undefined);
    };
    const id = newOperationId();
    let result: unknown = 'pending';
    void runCommand('identity_update_display_name', {}, { operationId: id, accountId: A, send, now }).then(
      (r) => (result = r),
    );
    await sent; // the pending record is written first (real IndexedDB time), then the clock starts
    await vi.advanceTimersByTimeAsync(29_999);
    expect(result).toBe('pending');
    expect(signal?.aborted).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(result).toEqual({ ok: false, error: { kind: 'unconfirmed' } });
    expect(signal?.aborted).toBe(true);
    const listed = await pendingCommands.list(A);
    expect(listed.ok && listed.value.map((c) => c.operationId)).toEqual([id]);
  });

  test('Retry after the timeout sends the same operation id and a late answer is confirmed', async () => {
    const id = newOperationId();
    const seen: unknown[] = [];
    const hang: Send = () => new Promise(() => undefined);
    const ok: Send = async (_n, args) => {
      seen.push(args.p_operation_id);
      return { kind: 'answer', body: { ok: true, value: 1 } };
    };
    const first = retryCommand('identity_update_display_name', {}, id, hang);
    await vi.advanceTimersByTimeAsync(30_000);
    expect(await first).toEqual({ ok: false, error: { kind: 'unconfirmed' } });
    expect(await retryCommand('identity_update_display_name', {}, id, ok)).toEqual({ ok: true, value: 1 });
    expect(seen).toEqual([id]);
  });
});
