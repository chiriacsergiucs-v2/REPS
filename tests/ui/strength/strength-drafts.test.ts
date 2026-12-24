// strength draft on the real device store (fake IndexedDB, M-idb, S2) and the finish rules of `createStrengthData`
// (C-ST-04, C-ST-08, C-ST-25; ADR-010, D-315, D-317, D-426, BR-019, BR-021). The server is an in-memory stub.
import { IDBFactory } from 'fake-indexeddb';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import {
  addSet,
  createStrengthData,
  deviceDrafts,
  type StrengthServer,
  type WorkoutDraft,
} from '../../../apps/web/src/domains/strength/index.ts';
import { draftStore } from '@reps/device';
import { closeDeviceStore } from '../../../apps/web/src/platform/device-store/index.ts';
import type { Decimal } from '@reps/shared/decimal';
import type { AccountId, OperationId, Uuid } from '@reps/shared/ids';
import { err, ok } from '@reps/shared/result';
import type { IanaZone, Instant } from '@reps/shared/time';

const A = 'aaaaaaaa-0000-4000-8000-000000000001' as AccountId;
const B = 'bbbbbbbb-0000-4000-8000-000000000002' as AccountId;
const ZONE = 'Europe/Bucharest' as IanaZone;
const NOW = '2026-12-08T08:00:00.000Z' as Instant;
const ROW = 'cccccccc-0000-4000-8000-000000000001' as Uuid;

type Answer = Awaited<ReturnType<StrengthServer['finishSession']>>;
function stubServer(answers: Answer[]) {
  const calls: { operationId: OperationId; payload: Record<string, unknown> }[] = [];
  const server = {
    finishSession: async (payload: Record<string, unknown>, opts: { operationId: OperationId }) => {
      calls.push({ operationId: opts.operationId, payload });
      return answers.shift() ?? err({ kind: 'unconfirmed' as const });
    },
    resumeSet: async () => ok(null),
  } as unknown as StrengthServer;
  return { server, calls };
}

const withSet = (draft: WorkoutDraft, reps: number): WorkoutDraft =>
  addSet(draft, {
    id: `dddddddd-0000-4000-8000-00000000000${reps}` as Uuid,
    exerciseId: ROW,
    exerciseName: 'Ramat cu bara',
    loadValue: '30' as Decimal,
    loadUnit: 'kg',
    reps,
    savedAt: NOW,
  });

beforeEach(() => {
  Object.defineProperty(globalThis, 'indexedDB', { configurable: true, value: new IDBFactory() });
});
afterEach(async () => {
  await closeDeviceStore();
});

describe('draft on the device', () => {
  test('T-077 TV-027 two saved sets survive a relaunch in order, in kg, with no duplicates; after discard none is offered (T-079)', async () => {
    const data = createStrengthData(stubServer([]).server, deviceDrafts);
    const started = await data.startDraft({ accountId: A, now: NOW, zone: ZONE });
    if (!started.ok) throw new Error('start');
    await data.saveDraft(withSet(withSet(started.value, 8), 1));
    await closeDeviceStore(); // relaunch
    const back = await createStrengthData(stubServer([]).server, deviceDrafts).loadDraft(A);
    expect(back.ok && back.value?.sets.map((s) => [s.position, s.loadValue, s.loadUnit, s.reps])).toEqual([
      [1, '30', 'kg', 8],
      [2, '30', 'kg', 1],
    ]);
    if (!back.ok || !back.value) throw new Error('draft');
    await data.discardDraft(back.value);
    await closeDeviceStore();
    expect(await data.loadDraft(A)).toEqual({ ok: true, value: null });
  });

  test('T-037 D-315 a second start while a draft exists is refused with that draft', async () => {
    const data = createStrengthData(stubServer([]).server, deviceDrafts);
    const first = await data.startDraft({ accountId: A, now: NOW, zone: ZONE });
    const second = await data.startDraft({ accountId: A, now: NOW, zone: ZONE });
    expect(second.ok).toBe(false);
    expect(!second.ok && second.error.kind === 'session_active' && first.ok && second.error.draft.sessionId).toBe(
      first.ok && first.value.sessionId,
    );
  });

  test('T-081 another account on the device neither sees nor uploads the draft', async () => {
    const { server, calls } = stubServer([]);
    const data = createStrengthData(server, deviceDrafts);
    await data.startDraft({ accountId: A, now: NOW, zone: ZONE });
    expect(await data.loadDraft(B)).toEqual({ ok: true, value: null });
    const own = await data.startDraft({ accountId: B, now: NOW, zone: ZONE });
    expect(own.ok).toBe(true);
    expect(calls).toHaveLength(0);
    const a = await data.loadDraft(A);
    expect(a.ok && a.value?.accountId).toBe(A);
  });

  test('T-080 an unreadable record is reported with its raw value and kept on the device', async () => {
    await draftStore.put({ accountId: A, schemaVersion: 1, sets: 'broken' } as never);
    const data = createStrengthData(stubServer([]).server, deviceDrafts);
    const read = await data.loadDraft(A);
    expect(read).toMatchObject({ ok: false, error: { kind: 'unreadable' } });
    const raw = await draftStore.get(A);
    expect(raw.ok && raw.value).toMatchObject({ sets: 'broken' });
  });
});

describe('finish (C-ST-08)', () => {
  test('T-021 D-426 a lost answer freezes the draft with its operation id; the retry sends the same id and clears it', async () => {
    const confirmed = ok({ sessionId: ROW, revision: 1, confirmedAt: NOW, setCount: 1 });
    const { server, calls } = stubServer([err({ kind: 'unconfirmed' }), confirmed]);
    const data = createStrengthData(server, deviceDrafts, () => 'eeeeeeee-0000-4000-8000-000000000001' as OperationId);
    const started = await data.startDraft({ accountId: A, now: NOW, zone: ZONE });
    if (!started.ok) throw new Error('start');
    const first = await data.finishDraft(withSet(started.value, 8), { now: NOW, online: true });
    expect(first.kind).toBe('unconfirmed');
    await closeDeviceStore(); // relaunch: the frozen draft is read back with its id
    const frozen = await data.loadDraft(A);
    if (!frozen.ok || !frozen.value) throw new Error('frozen');
    expect(frozen.value.status).toBe('unconfirmed');
    expect(await data.discardDraft(frozen.value)).toEqual({ ok: false, error: { kind: 'unconfirmed' } });
    expect((await data.finishDraft(frozen.value, { now: NOW, online: true })).kind).toBe('finished');
    expect(calls.map((c) => c.operationId)).toEqual([
      'eeeeeeee-0000-4000-8000-000000000001',
      'eeeeeeee-0000-4000-8000-000000000001',
    ]);
    expect(await data.loadDraft(A)).toEqual({ ok: true, value: null });
  });

  test('T-220 SM-3 rows 17-19 (D-475, D-486) a finish answered unauthenticated is its own outcome; the draft stays frozen with its operation id, discard refused; after sign-in the retry sends the same id', async () => {
    const confirmed = ok({ sessionId: ROW, revision: 1, confirmedAt: NOW, setCount: 1 });
    const { server, calls } = stubServer([err({ kind: 'unauthenticated' }), confirmed]);
    const data = createStrengthData(server, deviceDrafts, () => 'eeeeeeee-0000-4000-8000-000000000002' as OperationId);
    const started = await data.startDraft({ accountId: A, now: NOW, zone: ZONE });
    if (!started.ok) throw new Error('start');
    const first = await data.finishDraft(withSet(started.value, 8), { now: NOW, online: true });
    // C-ST-08 (D-486): told apart from a lost answer, so SCR-021 can ask the person to sign in (SM-3 row 18).
    expect(first.kind).toBe('unauthenticated');
    if (first.kind !== 'unauthenticated') throw new Error('outcome');
    expect([first.draft.status, first.draft.finishOperationId]).toEqual([
      'unconfirmed',
      'eeeeeeee-0000-4000-8000-000000000002',
    ]);
    await closeDeviceStore(); // the person signs in again: the draft is read back from the device
    const kept = await data.loadDraft(A);
    if (!kept.ok || !kept.value) throw new Error('kept');
    expect([kept.value.status, kept.value.finishOperationId, kept.value.sets.length]).toEqual([
      'unconfirmed',
      'eeeeeeee-0000-4000-8000-000000000002',
      1,
    ]);
    expect(await data.discardDraft(kept.value)).toEqual({ ok: false, error: { kind: 'unconfirmed' } });
    expect((await data.finishDraft(kept.value, { now: NOW, online: true })).kind).toBe('finished');
    expect(calls.map((c) => c.operationId)).toEqual([
      'eeeeeeee-0000-4000-8000-000000000002',
      'eeeeeeee-0000-4000-8000-000000000002',
    ]);
    expect(calls[1]?.payload).toEqual(calls[0]?.payload);
    expect(await data.loadDraft(A)).toEqual({ ok: true, value: null });
  });

  test('T-024 D-426 already_confirmed under another id clears the draft without a second session', async () => {
    const { server } = stubServer([err({ kind: 'already_confirmed', sessionId: ROW, revision: 1 })]);
    const data = createStrengthData(server, deviceDrafts);
    const started = await data.startDraft({ accountId: A, now: NOW, zone: ZONE });
    if (!started.ok) throw new Error('start');
    expect(await data.finishDraft(withSet(started.value, 8), { now: NOW, online: true })).toEqual({
      kind: 'already_confirmed',
      sessionId: ROW,
    });
    expect(await data.loadDraft(A)).toEqual({ ok: true, value: null });
  });

  test('D-317 offline finish sends nothing and keeps the draft editable; a refusal keeps it with no finish id', async () => {
    const { server, calls } = stubServer([err({ kind: 'invalid', field: 'sets', code: 'invalid_set' })]);
    const data = createStrengthData(server, deviceDrafts);
    const started = await data.startDraft({ accountId: A, now: NOW, zone: ZONE });
    if (!started.ok) throw new Error('start');
    const draft = withSet(started.value, 8);
    expect(await data.finishDraft(draft, { now: NOW, online: false })).toEqual({ kind: 'offline' });
    expect(calls).toHaveLength(0);
    const refused = await data.finishDraft(draft, { now: NOW, online: true });
    expect(refused.kind).toBe('rejected');
    const kept = await data.loadDraft(A);
    expect(kept.ok && kept.value && [kept.value.status, kept.value.finishOperationId, kept.value.sets.length]).toEqual([
      'in_progress',
      null,
      1,
    ]);
  });

  test('AC-F018-07 the elapsed time is sent beside the payload, not inside the compared input', async () => {
    const { server, calls } = stubServer([ok({ sessionId: ROW, revision: 1, confirmedAt: NOW, setCount: 1 })]);
    const data = createStrengthData(server, deviceDrafts);
    const started = await data.startDraft({ accountId: A, now: NOW, zone: ZONE });
    if (!started.ok) throw new Error('start');
    await data.finishDraft(withSet(started.value, 8), { now: '2026-12-08T08:45:00.000Z' as Instant, online: true });
    expect(calls[0]?.payload).toMatchObject({ sessionDate: '2026-12-08', entryZone: ZONE, elapsedMs: 2_700_000 });
  });
});

describe('a late answer never touches a newer draft', () => {
  async function overlap(late: Answer) {
    let answerLate!: (a: Answer) => void;
    const held = new Promise<Answer>((resolve) => (answerLate = resolve));
    let calls = 0;
    const server = {
      finishSession: () => (++calls === 1 ? held : Promise.resolve(ok({ sessionId: ROW }))),
    } as unknown as StrengthServer;
    const data = createStrengthData(server, deviceDrafts);
    const first = await data.startDraft({ accountId: A, now: NOW, zone: ZONE });
    if (!first.ok) throw new Error('start');
    // The launch retry: sent, not answered yet.
    const launch = data.finishDraft(withSet(first.value, 8), { now: NOW, online: true });
    await expect.poll(() => calls).toBe(1);
    // The person's Retry is answered, and a newer workout is started.
    const frozen = await data.loadDraft(A);
    if (!frozen.ok || !frozen.value) throw new Error('frozen');
    await data.finishDraft(frozen.value, { now: NOW, online: true });
    const newer = await data.startDraft({ accountId: A, now: NOW, zone: ZONE });
    if (!newer.ok) throw new Error('newer');
    answerLate(late);
    await launch;
    const kept = await data.loadDraft(A);
    expect(kept.ok && kept.value).toEqual(newer.value);
  }

  test.each([
    ['unconfirmed', err({ kind: 'unconfirmed' as const })],
    ['unauthenticated', err({ kind: 'unauthenticated' as const })],
    ['storage_unavailable', err({ kind: 'storage_unavailable' as const })],
    ['rejected', err({ kind: 'invalid' as const, field: 'unknown' as const, code: 'x' })],
    ['finished', ok({ sessionId: ROW })],
    ['already_confirmed', err({ kind: 'already_confirmed' as const, sessionId: ROW })],
  ])('%s', async (_name, late) => {
    await overlap(late as Answer);
  });

  test('a stale copy of a finished draft is not written back or sent', async () => {
    const { server, calls } = stubServer([]);
    const data = createStrengthData(server, deviceDrafts);
    const first = await data.startDraft({ accountId: A, now: NOW, zone: ZONE });
    if (!first.ok) throw new Error('start');
    await data.discardDraft(first.value);
    const newer = await data.startDraft({ accountId: A, now: NOW, zone: ZONE });
    const late = await data.finishDraft(withSet(first.value, 8), { now: NOW, online: true });
    expect(late).toEqual({ kind: 'superseded' });
    expect(calls).toHaveLength(0);
    const kept = await data.loadDraft(A);
    expect(kept.ok && kept.value).toEqual(newer.ok && newer.value);
  });
});
