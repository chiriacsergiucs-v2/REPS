// T-254 (AC-F091-03): validateWaterAmount. T-255 (AC-F092-03): fastDuration. Pure model checks, same vectors as the
// SQL tests T-249 and T-251.
import { describe, expect, test } from 'vitest';
import { fastDuration, validateWaterAmount } from '../../../apps/web/src/domains/food/index.ts';
import type { Instant } from '../../../apps/web/src/shared/time.ts';

const at = (iso: string) => iso as Instant;

describe('T-254 validateWaterAmount', () => {
  test('T-254 whole millilitres above zero are accepted as typed', () => {
    expect(validateWaterAmount('250')).toEqual({ ok: true, value: 250 });
    expect(validateWaterAmount(' 1500 ')).toEqual({ ok: true, value: 1500 });
    expect(validateWaterAmount('1')).toEqual({ ok: true, value: 1 });
  });

  test('T-254 there is no upper bound below the safe integer range', () => {
    expect(validateWaterAmount('9007199254740991')).toEqual({ ok: true, value: Number.MAX_SAFE_INTEGER });
  });

  test('T-254 empty text is required, never 0', () => {
    expect(validateWaterAmount('')).toEqual({
      ok: false,
      error: { kind: 'invalid', field: 'amountMl', code: 'required' },
    });
    expect(validateWaterAmount('   ')).toMatchObject({ ok: false, error: { code: 'required' } });
  });

  test.each(['0', '00', '-250', '2.5', '2,5', '1e3', 'abc', '250 ml', '9007199254740992'])(
    'T-254 %j is refused with its typed error and is not rounded',
    (raw) => {
      expect(validateWaterAmount(raw)).toEqual({
        ok: false,
        error: { kind: 'invalid', field: 'amountMl', code: 'whole_positive' },
      });
    },
  );
});

describe('T-255 fastDuration', () => {
  test('T-255 a finished fast gives whole minutes and is not open', () => {
    expect(
      fastDuration({
        startedAt: at('2026-12-07T20:00:00.000Z'),
        endedAt: at('2026-12-08T12:05:30.000Z'),
        now: at('2026-12-09T00:00:00.000Z'),
      }),
    ).toEqual({ ok: true, value: { minutes: 965, open: false } });
  });

  test('T-255 an open fast is measured to now and is open', () => {
    expect(
      fastDuration({ startedAt: at('2026-12-07T20:00:00.000Z'), endedAt: null, now: at('2026-12-07T21:30:59.000Z') }),
    ).toEqual({ ok: true, value: { minutes: 90, open: true } });
  });

  test('T-255 an instant start and end give zero minutes', () => {
    const i = at('2026-12-07T20:00:00.000Z');
    expect(fastDuration({ startedAt: i, endedAt: i, now: i })).toEqual({
      ok: true,
      value: { minutes: 0, open: false },
    });
  });

  test('T-255 an end before the start is an error, never a negative duration', () => {
    expect(
      fastDuration({
        startedAt: at('2026-12-07T20:00:00.000Z'),
        endedAt: at('2026-12-07T19:59:00.000Z'),
        now: at('2026-12-09T00:00:00.000Z'),
      }),
    ).toEqual({ ok: false, error: { kind: 'end_before_start' } });
  });

  test('T-255 offsets are compared as instants, not as text', () => {
    expect(
      fastDuration({
        startedAt: at('2026-12-07T22:00:00+02:00'),
        endedAt: at('2026-12-07T20:30:00Z'),
        now: at('2026-12-09T00:00:00Z'),
      }),
    ).toEqual({ ok: true, value: { minutes: 30, open: false } });
  });
});
