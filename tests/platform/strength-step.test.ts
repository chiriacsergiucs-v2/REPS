// The logger's ± buttons (ADR-062).
import { expect, test } from 'vitest';
import { stepTyped } from '@reps/app-core/strength';

test('steps a typed number with a comma, starts an empty field, never goes under zero', () => {
  expect(stepTyped('37,5', 2.5, 1)).toBe('40');
  expect(stepTyped('40', 2.5, -1)).toBe('37,5');
  expect(stepTyped('', 2.5, 1)).toBe('2,5');
  expect(stepTyped('', 1, -1)).toBe('');
  expect(stepTyped('1', 2.5, -1)).toBe('1');
});
