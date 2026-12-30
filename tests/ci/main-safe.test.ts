// T-218 (QG-01; Task 549): the main-push skip decision is false for a forced push, a non-ancestor, a missing, pending or
// failed predecessor run, a release label or branch, an ambiguous pull request association and any thrown check; true
// only when every condition holds. The thunks are fakes: no git and no network.
import { describe, expect, test, vi } from 'vitest';
import { decideMainSafe, greenBase } from '../../scripts/ci/main-safe.mjs';

const BEFORE = 'a'.repeat(40);
const good = () => ({
  event: 'push',
  ref: 'refs/heads/main',
  forced: 'false',
  before: BEFORE as string | undefined,
  isAncestor: (): unknown => true,
  previousSuccess: (): unknown => true,
  ordinary: (): unknown => true,
});
const decide = (over: Partial<ReturnType<typeof good>> = {}) => decideMainSafe({ ...good(), ...over });

describe('T-218 greenBase', () => {
  const [a, b, c] = ['a', 'b', 'c'].map((x) => x.repeat(40)) as [string, string, string];
  test('is the newest green ancestor, never HEAD itself, and undefined when there is none', () => {
    expect(greenBase([a, b, c], a, () => true)).toBe(b);
    expect(greenBase([a, b, c], 'f'.repeat(40), (sha: string) => sha === c)).toBe(c);
    expect(greenBase([a], a, () => true)).toBeUndefined();
    expect(greenBase([''], a, () => true)).toBeUndefined();
  });
});

describe('T-218 decideMainSafe', () => {
  test('true only when every condition holds', () => {
    expect(decide()).toBe(true);
  });

  test.each([
    ['a pull request event', { event: 'pull_request' }],
    ['another branch', { ref: 'refs/heads/feature' }],
    ['a forced push', { forced: 'true' }],
    ['an unset forced flag', { forced: '' }],
    ['a missing before sha', { before: undefined }],
    ['a short before sha', { before: 'abc123' }],
    ['a non-hex before sha', { before: 'g'.repeat(40) }],
  ])('false for %s', (_name, over) => {
    expect(decide(over)).toBe(false);
  });

  test('false for a non-ancestor', () => {
    expect(decide({ isAncestor: () => false })).toBe(false);
  });

  test.each([
    ['missing', false],
    ['pending', false],
    ['failed', false],
    ['not literally true', 'true'],
  ])('false for a %s predecessor run', (_name, answer) => {
    expect(decide({ previousSuccess: () => answer })).toBe(false);
  });

  test.each([
    ['a release label or branch', false],
    ['an ambiguous pull request association', false],
  ])('false for %s', (_name, answer) => {
    expect(decide({ ordinary: () => answer })).toBe(false);
  });

  test.each(['isAncestor', 'previousSuccess', 'ordinary'] as const)('false when the %s check throws', (name) => {
    expect(
      decide({
        [name]: () => {
          throw new Error('boom');
        },
      }),
    ).toBe(false);
  });

  test('later checks are not called once an earlier condition fails', () => {
    const previousSuccess = vi.fn(() => true);
    const ordinary = vi.fn(() => true);
    expect(decide({ isAncestor: () => false, previousSuccess, ordinary })).toBe(false);
    expect(previousSuccess).not.toHaveBeenCalled();
    expect(ordinary).not.toHaveBeenCalled();
    expect(decide({ previousSuccess: () => false, ordinary })).toBe(false);
    expect(ordinary).not.toHaveBeenCalled();
  });

  test('a plain value works as well as a thunk, and a non-true value is false', () => {
    expect(decideMainSafe({ ...good(), isAncestor: true, previousSuccess: true, ordinary: true })).toBe(true);
    expect(decideMainSafe({ ...good(), ordinary: undefined })).toBe(false);
  });
});
