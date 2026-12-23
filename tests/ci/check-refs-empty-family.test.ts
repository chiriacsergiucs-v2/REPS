// Task 814 (D-729 catch-up): scripts/check-refs.mjs fails when a whole id family has no definition left, so its
// references cannot go unchecked in silence. Run on a temporary docs tree.
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { FAMILIES } from '../../scripts/lib/id-families.mjs';

const script = resolve('scripts/check-refs.mjs');
const sample: Record<string, string> = {
  AC: 'AC-F001-01',
  UIAC: 'UIAC-SCR001-01',
  QG: 'QG-01',
  LEG: 'LEG-01',
  OD: 'OD-1',
};
const idOf = (family: string) => sample[family] ?? `${family}-001`;

let root = '';
const write = (path: string, text: string) => {
  mkdirSync(dirname(join(root, path)), { recursive: true });
  writeFileSync(join(root, path), text);
};
const definitions = (without?: string) =>
  write(
    'docs/defs.md',
    Object.keys(FAMILIES)
      .filter((f) => f !== without)
      .map((f) => `| ${idOf(f)} | x |`)
      .join('\n'),
  );
const run = () => spawnSync(process.execPath, [script], { cwd: root, encoding: 'utf8' });

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'reps-refs-'));
  write('docs/adr/ADR-001-x.md', 'x\n');
  mkdirSync(join(root, 'docs/adr-done'));
  write('docs/baseline/Reps-baseline.md', 'x\n');
  write('docs/flow-02/features.json', '[{"id":"F-001"}]');
  write('scripts/refs-allow.json', '{}');
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

describe('Task 814 empty id family', () => {
  test('P: a tree that defines every family passes', () => {
    definitions();
    const result = run();
    expect(result.stderr).toBe('');
    expect(result.status).toBe(0);
  });

  // G is checked by check-ledgers.mjs, not here.
  test.each(Object.keys(FAMILIES).filter((f) => f !== 'G'))('N: an emptied %s family fails', (family) => {
    definitions(family);
    const result = run();
    expect(result.status).toBe(1);
    expect(result.stderr).toContain(`no ${family} definition found`);
  });

  test('N: an emptied ADR or feature family fails', () => {
    definitions();
    rmSync(join(root, 'docs/adr/ADR-001-x.md'));
    write('docs/flow-02/features.json', '[]');
    const result = run();
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('no ADR definition found');
    expect(result.stderr).toContain('no F definition found');
  });
});
