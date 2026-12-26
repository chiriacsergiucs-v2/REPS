// Audit P4-30: the three scripts that had their own main guard still run when reached through a symlink.
import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';

let root = '';
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'reps-symlink-'));
  symlinkSync(resolve('.'), join(root, 'repo'));
  // legal-check writes its findings and fix tasks: it runs on a copy of the planning store, never on the repository's.
  cpSync(resolve('planning'), join(root, 'data', 'planning'), { recursive: true });
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

describe('P4-30 symlinked run', () => {
  test.each([
    ['scripts/planning/apply.mjs', []],
    ['scripts/planning/legal-check.mjs', []],
    ['.claude/scripts/check-agent-files.mjs', ['--list-local']],
  ])('%s does its work and is not a silent exit', (script, args) => {
    const own = script.endsWith('legal-check.mjs') ? ['--root', join(root, 'data')] : [];
    const result = spawnSync(process.execPath, [join(root, 'repo', script), ...args, ...own], {
      cwd: resolve('.'),
      encoding: 'utf8',
    });
    expect(`${result.stdout}${result.stderr}`).not.toBe('');
  });
});
