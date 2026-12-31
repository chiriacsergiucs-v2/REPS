// Task 869 (ledger A9-13): the consent data adapter with the backend door faked. Covers the `sql_error` → `unconfirmed`
// mapping of a read, the previewInvitation shape fallback and the grant-history sort with its version tiebreak.
import { beforeEach, describe, expect, test, vi } from 'vitest';
import type { Uuid } from '@reps/shared/ids';

const door = vi.hoisted(() => ({ query: vi.fn(), callFunction: vi.fn() }));
vi.mock('@reps/backend', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@reps/backend')>()),
  query: door.query,
  callFunction: door.callFunction,
}));

const { consentData } = await import('@reps/domain-consent/data');

const REL = 'aa000000-0000-4000-8000-000000000001' as Uuid;
const row = (id: string, version: number, changed_at: string, category = 'workouts') => ({
  id,
  relationship_id: REL,
  category,
  version,
  state: 'shared',
  changed_at,
});

beforeEach(() => {
  door.query.mockReset();
  door.callFunction.mockReset();
});

describe('consentData.previewInvitation', () => {
  test('a database error is unconfirmed, never a SQLSTATE in the value', async () => {
    door.callFunction.mockResolvedValue({ kind: 'sql_error', sqlstate: '42501' });
    expect(await consentData.previewInvitation({ token: 't' })).toEqual({ ok: false, error: { kind: 'unconfirmed' } });
  });

  test('an answer without a value or an error falls back to the invalid shape', async () => {
    door.callFunction.mockResolvedValue({ kind: 'answer', body: { ok: true } });
    expect(await consentData.previewInvitation({ code: 'K7Q4MZX2PA' })).toEqual({
      ok: false,
      error: { kind: 'invalid', field: 'unknown', code: 'shape' },
    });
  });

  test('the token or the code is sent, the other one is null', async () => {
    door.callFunction.mockResolvedValue({ kind: 'answer', body: { ok: true, value: { label: 'x' } } });
    await consentData.previewInvitation({ token: 'tok' });
    await consentData.previewInvitation({ code: 'COD' });
    expect(door.callFunction).toHaveBeenNthCalledWith(1, 'consent_preview_invitation', {
      p_token: 'tok',
      p_code: null,
    });
    expect(door.callFunction).toHaveBeenNthCalledWith(2, 'consent_preview_invitation', {
      p_token: null,
      p_code: 'COD',
    });
  });
});

describe('consentData.getGrantHistory', () => {
  test('newest first, a tie on the time goes to the higher version', async () => {
    door.query.mockResolvedValue({
      ok: true,
      value: [
        row('a0000000-0000-4000-8000-000000000001', 1, '2026-12-01T10:00:00.000Z'),
        row('a0000000-0000-4000-8000-000000000002', 2, '2026-12-02T10:00:00.000Z'),
        row('a0000000-0000-4000-8000-000000000003', 3, '2026-12-02T10:00:00.000Z'),
      ],
    });
    const done = await consentData.getGrantHistory({ relationshipId: REL });
    expect(done.ok && done.value.map((g) => g.version)).toEqual([3, 2, 1]);
  });

  test('rows of another relationship are dropped on the device too', async () => {
    door.query.mockResolvedValue({
      ok: true,
      value: [
        { ...row('a0000000-0000-4000-8000-000000000001', 1, '2026-12-01T10:00:00.000Z'), relationship_id: 'other' },
      ],
    });
    const done = await consentData.getGrantHistory({ relationshipId: REL });
    expect(done.ok && done.value).toEqual([]);
  });

  test('a read fault is mapped through readError', async () => {
    door.query.mockResolvedValue({ ok: false, error: { kind: 'sql_error', sqlstate: 'XX000' } });
    expect(await consentData.getGrantHistory({ relationshipId: REL })).toEqual({
      ok: false,
      error: { kind: 'unconfirmed' },
    });
  });
});

const { circleData } = await import('@reps/domain-consent');

describe('circleData.roster refusals', () => {
  test.each([
    ['not_found', 'not_found'],
    ['unauthenticated', 'unauthenticated'],
    ['forbidden', 'unconfirmed'],
  ])('%s reads as %s', async (kind, expected) => {
    door.callFunction.mockResolvedValue({ kind: 'answer', body: { ok: false, error: { kind } } });
    expect(await circleData.roster({ circleId: REL })).toEqual({ ok: false, error: { kind: expected } });
  });
});

describe('consentData.getConnection', () => {
  const other = 'aa000000-0000-4000-8000-000000000002' as Uuid;

  test('calls of one render share one read; a later call reads again', async () => {
    door.query.mockResolvedValue({ ok: true, value: [] });
    door.callFunction.mockResolvedValue({ kind: 'answer', body: [] });
    const reads = () => door.query.mock.calls.length + door.callFunction.mock.calls.length;
    await consentData.listMyConnections();
    const one = reads();
    await Promise.all([
      consentData.getConnection({ relationshipId: REL }),
      consentData.getConnection({ relationshipId: other }),
    ]);
    expect(reads()).toBe(2 * one);
    await consentData.getConnection({ relationshipId: REL });
    expect(reads()).toBe(3 * one);
  });
});
