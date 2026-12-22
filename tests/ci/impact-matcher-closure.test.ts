// Task 809 (D-729 catch-up): sqlClosure follows `@reps/*` aliases through a package's `exports` map and fails closed on
// one it cannot resolve. Run on a small temporary workspace.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { sqlClosure } from '../../scripts/ci/impact-matcher.mjs';

let root = '';
const write = (path: string, text: string) => {
  mkdirSync(dirname(join(root, path)), { recursive: true });
  writeFileSync(join(root, path), text);
};
const manifest = (name: string, exports: unknown) =>
  write(`packages/${name}/package.json`, JSON.stringify({ name: `@reps/${name}`, exports }));
const test_ = (source: string) => write('tests/integration/a.test.ts', source);

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'reps-closure-'));
  write('vitest.config.ts', 'export default {};\n');
  manifest('kit', { '.': './src/index.ts', './named': './src/other/named.ts', './*': './src/*.ts' });
  write('packages/kit/src/index.ts', 'export {};\n');
  write('packages/kit/src/other/named.ts', 'export {};\n');
  write('packages/kit/src/wild.ts', "import './inner.ts';\n");
  write('packages/kit/src/inner.ts', 'export {};\n');
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

describe('Task 809 alias closure', () => {
  test('P: the root export, a named subpath and a ./* export resolve, with their own imports', () => {
    test_("import a from '@reps/kit';\nimport b from '@reps/kit/named';\nconst c = await import('@reps/kit/wild');\n");
    const closure = sqlClosure(root);
    for (const file of ['index.ts', 'other/named.ts', 'wild.ts', 'inner.ts'])
      expect(closure.has(`packages/kit/src/${file}`), file).toBe(true);
  });

  test.each([
    ['an unknown package', '@reps/nope'],
    ['a subpath whose wildcard target does not exist', '@reps/kit/absent'],
  ])('N: %s throws', (_name, spec) => {
    test_(`import x from '${spec}';\n`);
    expect(() => sqlClosure(root)).toThrow(`cannot resolve ${spec} from tests/integration/a.test.ts`);
  });

  test('N: a subpath with no matching export and no wildcard throws', () => {
    manifest('kit', { '.': './src/index.ts' });
    test_("import x from '@reps/kit/named';\n");
    expect(() => sqlClosure(root)).toThrow('cannot resolve @reps/kit/named');
  });
});
