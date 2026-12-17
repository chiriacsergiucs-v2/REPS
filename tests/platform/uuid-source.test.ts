// Task 750 (planning/test-gaps.md row 748, unit): the shared uuid source of @reps/backend (`setUuidSource`, default,
// override, reset) and the strength draft's session id coming from it (`startDraft`, C-ST-04; Task 748).
import { newOperationId, newUuid, setUuidSource } from '@reps/backend';
import { createStrengthData, type DraftPort, type StrengthServer, type WorkoutDraft } from '@reps/domain-strength';
import type { AccountId } from '@reps/shared/ids';
import { err, ok } from '@reps/shared/result';
import type { IanaZone, Instant } from '@reps/shared/time';
import { afterEach, describe, expect, test, vi } from 'vitest';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const ACCOUNT = 'aaaaaaaa-0000-4000-8000-000000000001' as AccountId;
const ZONE = 'Europe/Bucharest' as IanaZone;
const NOW = '2026-12-08T08:00:00.000Z' as Instant;
const FIXED = '99999999-9999-4999-8999-999999999999';

// The default source is `crypto.randomUUID`; keep a function that restores it for the other tests.
const defaultSource = () => crypto.randomUUID();
afterEach(() => {
  setUuidSource(defaultSource);
  vi.restoreAllMocks();
});

function memoryDrafts(initial: WorkoutDraft | null = null) {
  let held = initial;
  const port: DraftPort = {
    get: async () => ok(held),
    put: async (draft) => {
      held = draft;
      return ok(draft);
    },
    remove: async () => {
      held = null;
      return ok(null);
    },
  };
  return { port, held: () => held };
}
const server = {} as unknown as StrengthServer;
const start = (data: ReturnType<typeof createStrengthData>) =>
  data.startDraft({ accountId: ACCOUNT, now: NOW, zone: ZONE });

describe('setUuidSource', () => {
  test('the default source gives valid, distinct uuids for operation ids and new uuids', () => {
    const ids = [newOperationId(), newOperationId(), newUuid(), newUuid()];
    for (const id of ids) expect(id).toMatch(UUID);
    expect(new Set(ids).size).toBe(4);
  });

  test('an override feeds both newOperationId and newUuid', () => {
    const source = vi.fn(() => FIXED);
    setUuidSource(source);
    expect(newOperationId()).toBe(FIXED);
    expect(newUuid()).toBe(FIXED);
    expect(source).toHaveBeenCalledTimes(2);
  });

  test('the last source set wins', () => {
    setUuidSource(() => 'first');
    setUuidSource(() => 'second');
    expect(newUuid()).toBe('second');
  });

  test('resetting to crypto.randomUUID goes back to random valid uuids', () => {
    setUuidSource(() => FIXED);
    setUuidSource(defaultSource);
    const id = newUuid();
    expect(id).toMatch(UUID);
    expect(id).not.toBe(FIXED);
  });

  test('a throwing source throws through both callers', () => {
    setUuidSource(() => {
      throw new Error('no secure random');
    });
    expect(() => newOperationId()).toThrow('no secure random');
    expect(() => newUuid()).toThrow('no secure random');
  });
});

describe('startDraft id source', () => {
  test('uses the injected backend source for the session id by default', async () => {
    setUuidSource(() => FIXED);
    const drafts = memoryDrafts();
    const started = await start(createStrengthData(server, drafts.port));
    expect(started.ok && started.value.sessionId).toBe(FIXED);
    expect(drafts.held()?.sessionId).toBe(FIXED);
  });

  test('with the default source the session id is a valid uuid, new for each draft', async () => {
    const a = await start(createStrengthData(server, memoryDrafts().port));
    const b = await start(createStrengthData(server, memoryDrafts().port));
    expect(a.ok && a.value.sessionId).toMatch(UUID);
    expect(b.ok && b.value.sessionId).toMatch(UUID);
    expect(a.ok && b.ok && a.value.sessionId !== b.value.sessionId).toBe(true);
  });

  test('an explicit makeSessionId wins over the backend source', async () => {
    setUuidSource(() => FIXED);
    const started = await start(createStrengthData(server, memoryDrafts().port, undefined, () => 'explicit-id'));
    expect(started.ok && started.value.sessionId).toBe('explicit-id');
  });

  test('a throwing source answers id_unavailable and stores nothing', async () => {
    setUuidSource(() => {
      throw new Error('no secure random');
    });
    const drafts = memoryDrafts();
    const put = vi.spyOn(drafts.port, 'put');
    const started = await start(createStrengthData(server, drafts.port));
    expect(started).toEqual(err({ kind: 'id_unavailable' }));
    expect(put).not.toHaveBeenCalled();
    expect(drafts.held()).toBeNull();
  });
});
