// D-724: `pnpm docs:check` runs every documentation check and reports all failures; `pnpm docs:generate` rebuilds
// every generated file that docs:check checks for freshness.
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { CHECKS, runAll } from '../../scripts/docs-check.mjs';
import { GENERATORS } from '../../scripts/docs-generate.mjs';

const scripts = JSON.parse(readFileSync('package.json', 'utf8')).scripts;
// check:* scripts that CI runs as their own S0 steps, not inside docs:check.
const OWN_STEP = new Set([
  'check:ids',
  'check:licences',
  'check:workflows',
  'check:quarantine',
  'check:mobile',
  'check:mobile-leave-out',
  'check:maestro',
]);

describe('docs runner', () => {
  test('docs:check covers every check:* script except the ones with their own CI step', () => {
    const expected = Object.entries(scripts)
      .filter(([name]) => name.startsWith('check:') && !OWN_STEP.has(name))
      .map(([, cmd]) => cmd.replace(/^node /, ''))
      .sort();
    expect(CHECKS.map((c) => c.join(' ')).sort()).toEqual(expected);
  });

  test('docs:generate rebuilds exactly the generated files docs:check checks for freshness', () => {
    const fresh = CHECKS.filter((c) => c.includes('--check')).map((c) => c[0]);
    expect([...GENERATORS].sort()).toEqual(fresh.sort());
    expect(GENERATORS[0]).toBe('scripts/build-scope.mjs');
  });

  test('every failure is reported, not only the first', async () => {
    const out = [];
    const failed = await runAll(
      [
        ['-e', 'process.exit(1)'],
        ['-e', 'console.log("ok")'],
        ['-e', 'console.error("stale"); process.exit(2)'],
      ],
      (s) => out.push(s),
    );
    expect(failed.map((r) => r.code)).toEqual([1, 2]);
    expect(out.join('')).toContain('ok');
    expect(out.join('')).toContain('stale');
  });
});
