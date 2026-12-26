// Audit P1-81: plan:ready refuses an unknown or missing --milestone value.
import { spawnSync } from 'node:child_process';
import { describe, expect, test } from 'vitest';

describe('P1-81 --milestone', () => {
  test.each([[['--milestone', 'v9']], [['--milestone']]])('%j exits 1 and names the four milestones', (args) => {
    const result = spawnSync(process.execPath, ['scripts/planning/ready.mjs', ...args], { encoding: 'utf8' });
    expect(result.status).toBe(1);
    for (const milestone of ['mvp', 'pilot', 'v1', 'v2']) expect(result.stderr).toContain(milestone);
    expect(result.stdout).toBe('');
  });
});
