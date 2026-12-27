// Task 115 (T-174): EN-1 to EN-8 for the measurement domain (`SRC_DOMAINS` in rules.ts). The folder passes the boundary
// test with its empty matrix row; an import of another domain from it fails EN-1/EN-2.
import { describe, expect, test } from 'vitest';
import { checkBoundaries, checkCycles, MATRIX, SRC_DOMAINS } from './rules.ts';
import { preparedWorkspaceTree, type SourceTree } from './source.ts';

const tree = preparedWorkspaceTree();
const base: SourceTree = {
  'packages/shared/src/result.ts': 'export type R = 1;',
  'packages/domain-measurement/src/index.ts': "export * from './model/index.ts';",
  'packages/domain-measurement/src/model/index.ts': "import type { R } from '@reps/shared/result';",
  'packages/domain-food/src/index.ts': 'export type F = 1;',
};
const rules = (tree: SourceTree) => checkBoundaries(tree).map((v) => v.rule);

describe('T-174 measurement domain boundaries (Task 115)', () => {
  test('T-174 measurement is a source domain with the empty matrix row', () => {
    expect(SRC_DOMAINS).toContain('measurement');
    expect(MATRIX.measurement).toEqual([]);
  });

  test('T-174 a measurement folder that imports only the kernel passes', () => {
    expect(checkBoundaries(base)).toEqual([]);
    expect(checkCycles(base)).toEqual([]);
  });

  test('T-174 EN-1/EN-2 an import of another domain from measurement fails', () => {
    const bad: SourceTree = {
      ...base,
      'packages/domain-measurement/src/data/index.ts': "import '@reps/domain-food';",
    };
    expect(rules(bad)).toContain('EN-1/EN-2');
  });

  test('T-174 the real measurement folders have no boundary violation', () => {
    expect(Object.keys(tree).some((f) => f.startsWith('packages/domain-measurement/src/'))).toBe(true);
    const mine = checkBoundaries(tree).filter((v) => v.detail.includes('measurement'));
    expect(mine).toEqual([]);
    expect(checkBoundaries(tree)).toEqual([]);
  });
});
