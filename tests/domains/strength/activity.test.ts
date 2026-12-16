// Task 86 (D-514, T-243, T-175): validateActivity and activityProblemKey. The vectors are those of
// supabase/tests/strength_activities.sql, so a value the model accepts is one the server accepts. Nothing is clamped.
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import {
  activityProblemKey,
  validateActivity,
  type ActivityFormValues,
  type ActivityMessageKey,
} from '../../../apps/web/src/domains/strength/model/index.ts';
import type { ActivityProblem } from '../../../apps/web/src/domains/strength/model/types.ts';

const form = (over: Partial<ActivityFormValues> = {}): ActivityFormValues => ({
  activityDate: '2026-12-11',
  kind: 'Mers',
  durationSeconds: '1800',
  distanceM: '',
  steps: '',
  note: '',
  ...over,
});
const problems = (over: Partial<ActivityFormValues>): ActivityProblem[] => {
  const result = validateActivity(form(over));
  if (result.ok) throw new Error('expected problems');
  return result.error;
};
const first = (over: Partial<ActivityFormValues>) => {
  const p = problems(over)[0];
  return `${p?.field}/${p?.code}`;
};

describe('T-243 validateActivity', () => {
  test('valid form text returns the input: kind NFC and space-trimmed, empty numbers null, blank note null', () => {
    expect(validateActivity(form({ kind: '  Alergare  ', distanceM: '5000,50', durationSeconds: '1800' }))).toEqual({
      ok: true,
      value: {
        activityDate: '2026-12-11',
        kind: 'Alergare',
        durationSeconds: 1800,
        distanceM: '5000.5',
        steps: null,
        note: null,
      },
    });
    expect(validateActivity(form({ durationSeconds: '', steps: '8000', note: '  Parc  ' }))).toEqual({
      ok: true,
      value: {
        activityDate: '2026-12-11',
        kind: 'Mers',
        durationSeconds: null,
        distanceM: null,
        steps: 8000,
        note: 'Parc',
      },
    });
  });

  test('the kind is NFC-normalized', () => {
    const decomposed = 'Mărs';
    const result = validateActivity(form({ kind: decomposed }));
    expect(result.ok && result.value.kind).toBe('Mărs');
  });

  test('a blank kind is required; 201 code points are too_long, also multi-byte; 200 pass', () => {
    expect(first({ kind: '   ' })).toBe('kind/required');
    expect(first({ kind: 'a'.repeat(201) })).toBe('kind/too_long');
    expect(first({ kind: 'ă'.repeat(201) })).toBe('kind/too_long');
    expect(first({ kind: '😀'.repeat(201) })).toBe('kind/too_long');
    expect(validateActivity(form({ kind: 'ă'.repeat(200) })).ok).toBe(true);
    expect(validateActivity(form({ kind: '😀'.repeat(200) })).ok).toBe(true);
  });

  test('a note of 2,001 code points is too_long; 2,000 pass', () => {
    expect(first({ note: 'n'.repeat(2001) })).toBe('note/too_long');
    const ok = validateActivity(form({ note: 'n'.repeat(2000) }));
    expect(ok.ok && ok.value.note).toBe('n'.repeat(2000));
  });

  test('no measure is measures required', () => {
    expect(first({ durationSeconds: '', distanceM: '', steps: '' })).toBe('measures/required');
    expect(first({ durationSeconds: '  ', distanceM: ' ', steps: '' })).toBe('measures/required');
  });

  test('a negative count or distance is negative', () => {
    expect(first({ durationSeconds: '-1' })).toBe('durationSeconds/negative');
    expect(first({ durationSeconds: '', steps: '-5' })).toBe('steps/negative');
    expect(first({ durationSeconds: '', distanceM: '-1' })).toBe('distanceM/negative');
  });

  test('a fraction, a value over 2,147,483,647 or text is invalid for a count, never rounded or clamped', () => {
    expect(first({ durationSeconds: '', steps: '2.5' })).toBe('steps/invalid');
    expect(first({ durationSeconds: '3000000000' })).toBe('durationSeconds/invalid');
    expect(first({ durationSeconds: '2147483648' })).toBe('durationSeconds/invalid');
    expect(first({ durationSeconds: 'treizeci' })).toBe('durationSeconds/invalid');
    const edge = validateActivity(form({ durationSeconds: '2147483647' }));
    expect(edge.ok && edge.value.durationSeconds).toBe(2147483647);
    const zero = validateActivity(form({ durationSeconds: '0' }));
    expect(zero.ok && zero.value.durationSeconds).toBe(0);
  });

  test('a non-numeric distance is invalid', () => {
    expect(first({ durationSeconds: '', distanceM: 'departe' })).toBe('distanceM/invalid');
    expect(first({ durationSeconds: '', distanceM: '1,2,3' })).toBe('distanceM/invalid');
  });

  test('an impossible date is not_a_date', () => {
    expect(first({ activityDate: 'ieri' })).toBe('activityDate/not_a_date');
    expect(first({ activityDate: '2026-02-30' })).toBe('activityDate/not_a_date');
    expect(first({ activityDate: '' })).toBe('activityDate/not_a_date');
  });

  test('every problem is returned with its field, in one answer', () => {
    const all = problems({ activityDate: 'x', kind: '', durationSeconds: '-1', note: 'n'.repeat(2001) });
    expect(all.map((p) => `${p.field}/${p.code}`)).toEqual([
      'activityDate/not_a_date',
      'kind/required',
      'durationSeconds/negative',
      'note/too_long',
    ]);
  });
});

describe('T-175 activityProblemKey', () => {
  const cases: Array<[ActivityProblem, ActivityMessageKey]> = [
    [{ kind: 'invalid', field: 'activityDate', code: 'not_a_date' }, 'activity.dateInvalid'],
    [{ kind: 'invalid', field: 'kind', code: 'required' }, 'activity.kindRequired'],
    [{ kind: 'invalid', field: 'kind', code: 'too_long' }, 'activity.kindTooLong'],
    [{ kind: 'invalid', field: 'note', code: 'too_long' }, 'activity.noteTooLong'],
    [{ kind: 'invalid', field: 'measures', code: 'required' }, 'activity.measuresRequired'],
    [{ kind: 'invalid', field: 'durationSeconds', code: 'negative' }, 'activity.notNegative'],
    [{ kind: 'invalid', field: 'durationSeconds', code: 'invalid' }, 'activity.wholeNumber'],
    [{ kind: 'invalid', field: 'steps', code: 'negative' }, 'activity.notNegative'],
    [{ kind: 'invalid', field: 'steps', code: 'invalid' }, 'activity.wholeNumber'],
    [{ kind: 'invalid', field: 'distanceM', code: 'negative' }, 'activity.notNegative'],
    [{ kind: 'invalid', field: 'distanceM', code: 'invalid' }, 'activity.number'],
  ];

  test.each(cases)('%j maps to %s', (problem, key) => {
    expect(activityProblemKey(problem)).toBe(key);
  });

  test('every problem the validator returns has a key', () => {
    const all = problems({ activityDate: 'x', kind: '', durationSeconds: '-1', distanceM: 'z', steps: '1.5' });
    for (const p of all) expect(activityProblemKey(p)).toMatch(/^activity\./);
  });

  test('the activity model imports no React or backend SDK', () => {
    const source = readFileSync('apps/web/src/domains/strength/model/activity.ts', 'utf8');
    const specifiers = [...source.matchAll(/from\s+'([^']+)'/g)].map((m) => m[1] ?? '');
    expect(specifiers.length).toBeGreaterThan(0);
    for (const s of specifiers) {
      expect(s).not.toMatch(/^react|^@supabase|platform|ui-kit/);
    }
  });
});
