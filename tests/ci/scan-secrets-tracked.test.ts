// Audit B008 P6-08: the tracked-files secret scan finds a secret in any tracked file, also beside an allowed fixture.
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { FIXTURES, scanTracked } from '../../scripts/scan-secrets.mjs';

const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_')));
// Built at run time, so this file holds no secret pattern itself.
const secret = ['sb', 'secret', 'zyxwvutsrqponmlk'].join('_');
let root = '';
const track = (path: string, text: string) => {
  mkdirSync(dirname(join(root, path)), { recursive: true });
  writeFileSync(join(root, path), text);
  execFileSync('git', ['add', path], { cwd: root, env });
};

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'reps-tracked-'));
  execFileSync('git', ['init', '-q'], { cwd: root, env });
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

describe('P6-08 scanTracked', () => {
  test('a secret in any tracked file is found, whatever its extension', () => {
    track('a/notes.cfg', `x=${secret}\n`);
    expect(scanTracked(root).hits).toEqual([{ file: 'a/notes.cfg', line: 1, pattern: 'backend secret key' }]);
  });

  test('a listed fixture passes, and another secret in the same file does not', () => {
    const [file, [allowed]] = ['scripts/maestro-check.mjs', FIXTURES['scripts/maestro-check.mjs'] as string[]];
    track(file, `${allowed}\n${secret}\n`);
    expect(scanTracked(root).hits.map((h) => h.line)).toEqual([2]);
  });
});
