// D-725: the integrated baseline draft is not tracked, so its generator is exercised here instead of by a freshness
// check: it must build into a temporary folder, embed the baseline and list its sources.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, test } from 'vitest';

const dir = mkdtempSync(join(tmpdir(), 'integrated-'));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe('integrated baseline draft build', () => {
  test('builds from the tracked sources into a given path', () => {
    const out = join(dir, 'draft.md');
    const log = execFileSync(process.execPath, ['scripts/build-integrated.mjs', '--out', out], { encoding: 'utf8' });
    const text = readFileSync(out, 'utf8');
    expect(log).toContain(`wrote ${out}`);
    expect(text.length).toBeGreaterThan(100_000);
    expect(text).toContain('# Sources and hashes');
    expect(text).toContain('`docs/baseline/Reps-baseline.md`');
    expect(text).toContain('`docs/flow-07/operating-model.md`');
  });
});
