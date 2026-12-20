// Task 88 (T-243, D-514): durationText turns the minutes and seconds fields into one duration text for validateActivity.
// Empty both is empty, 1 min 30 s is "90", a non-whole text is passed on so the validator names it, nothing is clamped.
import { describe, expect, test } from 'vitest';
import { activityProblemKey, validateActivity, type ActivityFormValues } from '@reps/domain-strength/model';
import { durationText } from '../../../apps/web/src/domains/strength/ui/ActivityScreen.tsx';

const validate = (minutes: string, seconds: string, over: Partial<ActivityFormValues> = {}) =>
  validateActivity({
    activityDate: '2026-12-11',
    kind: 'Mers',
    durationSeconds: durationText(minutes, seconds),
    distanceM: '',
    steps: '100',
    note: '',
    ...over,
  });
const keys = (minutes: string, seconds: string) => {
  const result = validate(minutes, seconds);
  return result.ok ? [] : result.error.map(activityProblemKey);
};

describe('T-243 durationText with validateActivity', () => {
  test('empty minutes and seconds give empty text, which is no duration', () => {
    expect(durationText('', '')).toBe('');
    expect(durationText('  ', ' ')).toBe('');
    const result = validate('', '');
    expect(result.ok && result.value.durationSeconds).toBeNull();
  });

  test('1 minute 30 seconds gives "90"', () => {
    expect(durationText('1', '30')).toBe('90');
    const result = validate('1', '30');
    expect(result.ok && result.value.durationSeconds).toBe(90);
  });

  test('one field alone and padded text are read as whole numbers', () => {
    expect(durationText('2', '')).toBe('120');
    expect(durationText('', '45')).toBe('45');
    expect(durationText(' 3 ', ' 5 ')).toBe('185');
    expect(durationText('0', '0')).toBe('0');
  });

  test('seconds above 59 are added, not clamped', () => {
    expect(durationText('1', '90')).toBe('150');
  });

  test('a non-whole minute or second text is passed on so the validator names wholeNumber', () => {
    expect(durationText('1.5', '30')).toBe('1.5');
    expect(durationText('1', '2,5')).toBe('2,5');
    expect(durationText('abc', '')).toBe('abc');
    expect(keys('1.5', '30')).toEqual(['activity.wholeNumber']);
    expect(keys('1', 'treizeci')).toEqual(['activity.wholeNumber']);
  });

  test('a negative gives notNegative', () => {
    expect(durationText('-1', '30')).toBe('-1');
    expect(keys('-1', '30')).toEqual(['activity.notNegative']);
    expect(keys('', '-5')).toEqual(['activity.notNegative']);
  });

  test('nothing is clamped: a value over the limit stays invalid', () => {
    expect(durationText('35791395', '0')).toBe('2147483700');
    expect(keys('35791395', '0')).toEqual(['activity.wholeNumber']);
  });
});
