// Task 356 (F-141): the measurement model. Labels are message keys, a bad value is refused and never clamped, and every
// typed server error has a copy key. That the model imports only the kernel is held by tests/architecture.
import { describe, expect, test } from 'vitest';
import { roBody } from '@reps/i18n/body';
import {
  groupByKind,
  kindKey,
  MEASUREMENT_KINDS,
  measurementErrorKey,
  validateMeasurementValue,
  type Measurement,
} from '@reps/domain-body/model';

describe('measurement model', () => {
  test('every kind maps to a message key that has a label', () => {
    for (const kind of MEASUREMENT_KINDS) expect(roBody[kindKey(kind)]).toBeTruthy();
  });

  test.each([
    ['waist', '', 'not_a_number'],
    ['waist', 'abc', 'not_a_number'],
    ['waist', '0', 'positive'],
    ['waist', '-3', 'positive'],
    ['body_fat', '100,1', 'too_large'],
    ['waist', '123456789012345678901', 'too_large'],
  ] as const)('%s "%s" is refused as %s', (kind, raw, code) => {
    expect(validateMeasurementValue(kind, raw)).toEqual({
      ok: false,
      error: { kind: 'invalid', field: 'value', code },
    });
  });

  test('a decimal comma is read and nothing is rounded or clamped', () => {
    expect(validateMeasurementValue('waist', '80,125')).toEqual({ ok: true, value: '80.125' });
    expect(validateMeasurementValue('body_fat', '100')).toEqual({ ok: true, value: '100' });
  });

  test.each([
    [{ kind: 'invalid', field: 'value', code: 'positive' }, 'body.error.value'],
    [{ kind: 'invalid', field: 'value', code: 'too_large' }, 'body.error.valueTooLarge'],
    [{ kind: 'invalid', field: 'journalDate' }, 'body.error.date'],
    [{ kind: 'invalid', field: 'kind' }, 'body.error.generic'],
    [{ kind: 'stale_revision' }, 'body.error.stale'],
    [{ kind: 'not_found' }, 'body.error.notFound'],
    [{ kind: 'consent_required' }, 'body.error.consent'],
    [{ kind: 'offline' }, 'body.error.offline'],
    [{ kind: 'unconfirmed' }, 'body.error.unconfirmed'],
    [{ kind: 'unauthenticated' }, 'body.error.signedOut'],
  ] as const)('%o has the copy key %s', (error, key) => {
    expect(measurementErrorKey(error)).toBe(key);
    expect(roBody[key]).toBeTruthy();
  });

  test('grouping follows the kind list, newest date first', () => {
    const m = (kind: Measurement['kind'], journalDate: string) => ({ kind, journalDate }) as Measurement;
    const grouped = groupByKind([m('neck', '2026-12-01'), m('waist', '2026-12-01'), m('waist', '2026-12-05')]);
    expect(grouped.map((g) => [g.kind, g.entries.map((e) => e.journalDate)])).toEqual([
      ['waist', ['2026-12-05', '2026-12-01']],
      ['neck', ['2026-12-01']],
    ]);
  });
});
