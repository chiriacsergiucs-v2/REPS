// Per-tab pending-command store (G-027, RV3-005; ADR-010, C-PL-01): an unconfirmed command keeps its operation id in
// memory, a retry of the same intent resends it, any definitive answer or a different payload gets a new one.
import { beforeEach, describe, expect, test } from 'vitest';
import {
  clearPendingStore,
  fingerprintOf,
  hasPending,
  operationIdFor,
  pendingKey,
  runWithPending,
} from '../../../apps/web/src/platform/commands/index.ts';
import { err, ok } from '../../../apps/web/src/shared/result.ts';
import type { OperationId } from '../../../apps/web/src/shared/ids.ts';

const KEY = pendingKey('acc', 'food_save_entry', 'new');
const PAYLOAD = { route: 'manual', labelEnergyValue: '60' };

type Answer = ReturnType<typeof ok<string>> | ReturnType<typeof err<{ kind: string }>>;
function run(answer: Answer, payload: unknown = PAYLOAD, key = KEY) {
  const ids: OperationId[] = [];
  const promise = runWithPending(key, payload, (id) => {
    ids.push(id);
    return Promise.resolve(answer as never);
  });
  return { ids, promise };
}
const unconfirmed = err({ kind: 'unconfirmed' });

beforeEach(() => clearPendingStore());

describe('pending-command store', () => {
  test('an unconfirmed command resends the same operation id on the next attempt', async () => {
    const first = run(unconfirmed);
    await first.promise;
    expect(hasPending(KEY)).toBe(true);
    const second = run(unconfirmed);
    await second.promise;
    const third = run(ok('saved'));
    await third.promise;
    expect(new Set([...first.ids, ...second.ids, ...third.ids]).size).toBe(1);
  });

  test('a definitive answer forgets the id: the next intent gets a new one', async () => {
    for (const answer of [ok('saved'), err({ kind: 'invalid' }), err({ kind: 'stale_revision' })]) {
      clearPendingStore();
      const first = run(unconfirmed);
      await first.promise;
      await run(answer).promise;
      expect(hasPending(KEY)).toBe(false);
      const next = run(ok('saved'));
      await next.promise;
      expect(next.ids[0]).not.toBe(first.ids[0]);
    }
  });

  test('another payload is another intent and gets a new id (one id with two payloads is a conflict)', async () => {
    const first = run(unconfirmed);
    await first.promise;
    const other = run(unconfirmed, { ...PAYLOAD, labelEnergyValue: '70' });
    await other.promise;
    expect(other.ids[0]).not.toBe(first.ids[0]);
  });

  test('another key or account never shares an id', async () => {
    const first = run(unconfirmed);
    await first.promise;
    const other = run(unconfirmed, PAYLOAD, pendingKey('acc2', 'food_save_entry', 'new'));
    await other.promise;
    expect(other.ids[0]).not.toBe(first.ids[0]);
  });

  test('offline sent nothing: the held id stays; unauthenticated keeps it for the next sign-in', async () => {
    const first = run(unconfirmed);
    await first.promise;
    await run(err({ kind: 'offline' })).promise;
    expect(hasPending(KEY)).toBe(true);
    await run(err({ kind: 'unauthenticated' })).promise;
    const last = run(ok('saved'));
    await last.promise;
    expect(last.ids[0]).toBe(first.ids[0]);
  });

  test('elapsedMs is not part of the intent', () => {
    expect(fingerprintOf({ a: 1, elapsedMs: 5 })).toBe(fingerprintOf({ a: 1, elapsedMs: 900 }));
    expect(operationIdFor(KEY, PAYLOAD)).not.toBe(operationIdFor(KEY, PAYLOAD)); // nothing held: each call is new
  });
});
