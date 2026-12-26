// Audit P1-42: merge-prs.sh never prints a PR it could not read, or a closed unmerged one, as done.
import { spawnSync } from 'node:child_process';
import { chmodSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';

const script = resolve('.claude/scripts/merge-prs.sh');
let bin = '';
/** A fake `gh`: it prints the given line, or fails when there is none. */
const run = (info: string | null) => {
  writeFileSync(join(bin, 'gh'), `#!/bin/sh\n${info === null ? 'exit 1' : `printf '${info}\\n'`}\n`);
  chmodSync(join(bin, 'gh'), 0o755);
  return spawnSync('bash', [script, 'o/r', '5'], {
    env: { ...process.env, PATH: `${bin}${delimiter}${process.env.PATH}`, MERGE_BUDGET_S: '1' },
    encoding: 'utf8',
  }).stdout;
};

beforeEach(() => {
  bin = mkdtempSync(join(tmpdir(), 'reps-merge-'));
  writeFileSync(join(bin, 'sleep'), '#!/bin/sh\nexec /bin/sleep 1\n');
  chmodSync(join(bin, 'sleep'), 0o755);
});
afterEach(() => rmSync(bin, { recursive: true, force: true }));

describe('P1-42 merge-prs states', () => {
  test('a failed read is blocked and left', () => {
    const out = run(null);
    expect(out).toContain('#5 BLOCKED cannot read the PR');
    expect(out).toContain('LEFT: 5');
    expect(out).not.toContain('DONE');
  });

  test('a closed unmerged PR is left, not done', () => {
    const out = run('closed\\tfalse\\tunknown\\tabc');
    expect(out).toContain('#5 closed, not merged');
    expect(out).toContain('LEFT: 5');
    expect(out).not.toContain('DONE');
  });

  test('a merged PR is done', () => {
    expect(run('closed\\ttrue\\tunknown\\tabc')).toContain('DONE');
  });
});
