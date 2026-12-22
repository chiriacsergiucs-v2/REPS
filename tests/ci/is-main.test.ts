// Task 808 (D-729 catch-up): scripts/lib/is-main.mjs, the main-module guard of the scripts.
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';

let root = '';
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'reps-is-main-'));
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

/** A folder holding the helper, a script that asks about itself and one that only imports that script. */
function place(name: string): string {
  const dir = join(root, name);
  mkdirSync(dir);
  cpSync('scripts/lib/is-main.mjs', join(dir, 'is-main.mjs'));
  writeFileSync(
    join(dir, 'entry.mjs'),
    "import { isMain } from './is-main.mjs';\nconsole.log(isMain(import.meta.url));\n",
  );
  writeFileSync(join(dir, 'importer.mjs'), "import './entry.mjs';\n");
  return dir;
}
const run = (file: string) => spawnSync(process.execPath, [file], { encoding: 'utf8' }).stdout.trim();

describe('Task 808 isMain', () => {
  test.each(['plain', 'with space', 'with#hash', 'with%25percent', 'ărătare'])(
    'true when started and false when imported, under "%s"',
    (name) => {
      const dir = place(name);
      expect(run(join(dir, 'entry.mjs'))).toBe('true');
      expect(run(join(dir, 'importer.mjs'))).toBe('false');
    },
  );

  test('true through a symlinked folder and a symlinked file', () => {
    const dir = place('real');
    symlinkSync(dir, join(root, 'link'));
    symlinkSync(join(dir, 'entry.mjs'), join(root, 'entry-link.mjs'));
    expect(run(join(root, 'link/entry.mjs'))).toBe('true');
    expect(run(join(root, 'entry-link.mjs'))).toBe('true');
  });

  test('false without an entry script', () => {
    const dir = place('eval');
    const code = `import(${JSON.stringify(join(dir, 'entry.mjs'))})`;
    expect(spawnSync(process.execPath, ['-e', code], { encoding: 'utf8' }).stdout.trim()).toBe('false');
  });
});
