// Task 318 (F-110): the training week and the plan meet only in src/app, each reached through its domain index (EN-3).
import { describe, expect, test } from 'vitest';
import { checkBoundaries } from './rules.ts';
import { preparedWorkspaceTree, specifiers } from './source.ts';

const tree = preparedWorkspaceTree();
const PATH = 'apps/web/src/app/training-aware-plan.ts';
const domainSpecifiers = (path: string) =>
  specifiers(tree[path] ?? '', path)
    .map((s) => s.specifier)
    .filter((s) => /domains?[/-]/.test(s));

describe('Task 318 training-aware composition', () => {
  test('the composition imports each domain only through its index.ts', () => {
    expect(domainSpecifiers(PATH).sort()).toEqual(['../domains/food/index.ts', '../domains/strength/index.ts']);
    expect(checkBoundaries(tree)).toEqual([]);
  });

  test('food imports no strength code', () => {
    const food = Object.keys(tree).filter((path) => /domain-food\/src\/|domains\/food\//.test(path));
    expect(food.length).toBeGreaterThan(0);
    expect(food.flatMap(domainSpecifiers).filter((s) => s.includes('strength'))).toEqual([]);
  });
});
