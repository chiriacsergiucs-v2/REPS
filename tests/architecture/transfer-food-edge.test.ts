// Task 97 (V1 edge transfer -> food): EN-1/EN-2 accept the transfer model's type import of the food index and still refuse
// the other direction and a deep import; the matrix constant and domains.md agree on the edge (EN-7).
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { checkBoundaries, checkDocs, docsMatrix, MATRIX } from './rules.ts';
import { readWorkspaceTree, type SourceTree } from './source.ts';

const domainsDoc = readFileSync('docs/flow-04/domains.md', 'utf8');
const rules = (violations: Array<{ rule: string }>) => violations.map((v) => v.rule);

const tree: SourceTree = {
  'packages/shared/src/result.ts': 'export type R = 1;',
  'apps/web/src/domains/food/index.ts': "export * from './model/types.ts';",
  'apps/web/src/domains/food/model/types.ts': 'export type FoodEntry = 1;',
  'apps/web/src/domains/transfer/index.ts': "export * from './model/export.ts';",
  'apps/web/src/domains/transfer/model/export.ts': "import type { FoodEntry } from '../../food/index.ts';",
};

describe('V1 edge transfer -> food', () => {
  test('EN-1/EN-2/EN-3/EN-4 accept the transfer model type import of the food index', () => {
    expect(checkBoundaries(tree)).toEqual([]);
  });

  test('the edge is not open the other way, and a deep import into food still fails', () => {
    const reverse: SourceTree = { ...tree, 'apps/web/src/domains/food/ui/F.tsx': "import '../../transfer/index.ts';" };
    expect(rules(checkBoundaries(reverse))).toContain('EN-1/EN-2');
    const deep: SourceTree = {
      ...tree,
      'apps/web/src/domains/transfer/model/deep.ts': "import '../../food/model/types.ts';",
    };
    expect(rules(checkBoundaries(deep))).toContain('EN-3');
  });

  test('without the edge in the matrix the same import fails (EN-1/EN-2)', () => {
    expect(rules(checkBoundaries(tree, { ...MATRIX, transfer: ['strength'] }))).toContain('EN-1/EN-2');
  });

  test('EN-7 the matrix holds transfer -> food and the docs table lists the same edge', () => {
    expect(MATRIX.transfer).toContain('food');
    expect(docsMatrix(domainsDoc).v1.transfer).toContain('food');
    expect(checkDocs(domainsDoc)).toEqual([]);
    expect(rules(checkDocs(domainsDoc, { ...MATRIX, transfer: ['strength'] }))).toContain('EN-7');
  });

  test('the real transfer model imports the food index, not a food file, and the real tree passes', () => {
    const real = readWorkspaceTree();
    const source = real['apps/web/src/domains/transfer/model/export-food-csv.ts'] ?? '';
    expect(source).toContain("from '../../food/index.ts'");
    expect(checkBoundaries(real)).toEqual([]);
  });
});
