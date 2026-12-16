// C-PL-05 `checkClientVersion` (G-009, D-450): this build against `platform_min_client_version()`, asked after sign-in
// with a fake transport (M-net). Unsupported only when the build is older than the minimum; a failed or malformed
// answer is an error, never "unsupported".
import { describe, expect, test } from 'vitest';
import { checkClientVersion, setCommandLog, type Send } from '../../../apps/web/src/platform/commands/index.ts';

const answer =
  (body: unknown): Send =>
  async () => ({ kind: 'answer', body });

describe('C-PL-05 checkClientVersion', () => {
  test('asks platform_min_client_version with no arguments', async () => {
    const calls: unknown[][] = [];
    await checkClientVersion({ send: async (...args) => (calls.push(args), { kind: 'answer', body: 0 }), build: 1 });
    expect(calls.map((c) => [c[0], c[1]])).toEqual([['platform_min_client_version', {}]]);
  });

  test.each([
    [0, 0, true],
    [5, 5, true],
    [7, 5, true],
    [4, 5, false],
    [0, 1, false],
  ])('build %i against minimum %i is supported: %s', async (build, minimum, supported) => {
    expect(await checkClientVersion({ send: answer(minimum), build })).toEqual({ ok: true, value: { supported } });
  });

  test('offline, unconfirmed and unauthenticated are passed through as errors', async () => {
    for (const kind of ['offline', 'unconfirmed', 'unauthenticated'] as const) {
      expect(await checkClientVersion({ send: async () => ({ kind }), build: 0 })).toEqual({
        ok: false,
        error: { kind },
      });
    }
  });

  test('a body that is not a whole number is an invalid answer, not an unsupported build', async () => {
    const restore = setCommandLog(() => undefined);
    for (const body of ['5', null, 1.5, { ok: true }]) {
      expect(await checkClientVersion({ send: answer(body), build: 0 })).toEqual({
        ok: false,
        error: { kind: 'invalid', field: 'unknown', code: 'shape' },
      });
    }
    setCommandLog(restore);
  });

  test('a raised SQLSTATE is an invalid answer', async () => {
    const restore = setCommandLog(() => undefined);
    expect(
      await checkClientVersion({ send: async () => ({ kind: 'sql_error', sqlstate: '42883' }), build: 0 }),
    ).toEqual({
      ok: false,
      error: { kind: 'invalid', field: 'unknown', code: '42883' },
    });
    setCommandLog(restore);
  });
});
