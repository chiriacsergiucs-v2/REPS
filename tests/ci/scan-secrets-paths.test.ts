// Task 781 (D-729 catch-up): scripts/scan-secrets.mjs fails on a named path that is not there, instead of scanning
// nothing and passing.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';

let root = '';
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'reps-scan-'));
  writeFileSync(join(root, 'clean.ts'), 'export const a = 1;\n');
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

const script = resolve('scripts/scan-secrets.mjs');
const run = (...paths: string[]) => spawnSync(process.execPath, [script, ...paths], { cwd: root, encoding: 'utf8' });

describe('Task 781 scan-secrets missing path', () => {
  test('N: a named missing path exits 2 and names it', () => {
    const result = run('gone');
    expect(result.status).toBe(2);
    expect(result.stderr).toContain('path not found: gone');
  });

  test('N: one missing path among existing ones still exits 2 without a pass line', () => {
    const result = run('clean.ts', 'gone', 'gone-too');
    expect(result.status).toBe(2);
    expect(result.stderr).toContain('path not found: gone, gone-too');
    expect(result.stdout).not.toContain('match(es)');
  });

  test('N: the default paths missing from the working directory exit 2', () => {
    expect(run().status).toBe(2);
  });

  test('P: existing paths are scanned', () => {
    expect(run('clean.ts').status).toBe(0);
  });
});
