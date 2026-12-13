// T-218: dashboard-only changes must run every jsdom test that renders dashboard code (QG-01, C5 Revision 2).
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';

const files = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? files(join(dir, entry.name)) : [join(dir, entry.name)],
  );
const ci = readFileSync('.github/workflows/ci.yml', 'utf8');

describe('T-218 dashboard UI isolation', () => {
  test('every UI-project test that imports the research dashboard lives in tests/ui/dashboard', () => {
    // The roots of the vitest ui project (vitest.config.ts); a dashboard test elsewhere would skip dashboard-only runs.
    const outside = ['tests/ui', 'tests/find-it', 'tests/security']
      .flatMap(files)
      .filter(
        (path) =>
          /\.test\.tsx?$/.test(path) &&
          !path.startsWith('tests/ui/dashboard/') &&
          readFileSync(path, 'utf8').includes('docs/research/dashboard'),
      );
    expect(outside).toEqual([]);
  });

  test('the dashboard UI step runs that folder and the product step excludes it', () => {
    expect(ci).toContain('run: pnpm test:ui tests/ui/dashboard --reporter');
    expect(ci).toContain("run: pnpm test:ui --exclude 'tests/ui/dashboard/**' --reporter");
  });
});
