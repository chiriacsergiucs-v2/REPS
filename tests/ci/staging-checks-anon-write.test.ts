// Task 810 (D-729 catch-up): T-200 reports an anonymous write and an anonymous column-only grant. The script runs with a
// stand-in `psql` that records the query it was given and answers with fixed rows.
import { spawnSync } from 'node:child_process';
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { compareSurface, listedFunctions, parseHosted } from '../../scripts/staging-checks.mjs';

let bin = '';
beforeEach(() => {
  bin = mkdtempSync(join(tmpdir(), 'reps-psql-'));
});
afterEach(() => rmSync(bin, { recursive: true, force: true }));

function apiSurface(rows: string[]) {
  writeFileSync(
    join(bin, 'psql'),
    `#!/usr/bin/env node
require('node:fs').writeFileSync(${JSON.stringify(join(bin, 'query'))}, process.argv.at(-1));
process.stdout.write(${JSON.stringify(rows.join('\n'))});
`,
  );
  chmodSync(join(bin, 'psql'), 0o755);
  return spawnSync(process.execPath, ['scripts/staging-checks.mjs', 'api-surface'], {
    encoding: 'utf8',
    env: { ...process.env, PATH: `${bin}${delimiter}${process.env.PATH}`, REPS_DB_URL: 'postgresql://stand-in' },
  });
}
const listed = listedFunctions(readFileSync('supabase/tests/api_surface.sql', 'utf8')).map(
  (s) => `function|${s}|f|t|f`,
);

describe('Task 810 anonymous writes', () => {
  test('P: a host where the anonymous role has nothing passes', () => {
    const result = apiSurface([...listed, 'r|food_entries|f|t|f']);
    expect(result.stderr).toBe('');
    expect(result.status).toBe(0);
  });

  test('N: an anonymous write with no read is reported and fails the run', () => {
    const result = apiSurface([...listed, 'r|food_entries|f|t|t']);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('T-200 anonymous role can write food_entries');
  });

  test('N: a column grant shows as read and write and both are reported', () => {
    expect(compareSurface([], parseHosted('r|t1|t|f|t')).problems).toEqual([
      'anonymous role can read t1',
      'anonymous role can write t1',
    ]);
  });

  test('the hosted query asks for column grants, not only table grants', () => {
    apiSurface(listed);
    const query = readFileSync(join(bin, 'query'), 'utf8');
    for (const privilege of ['select', 'insert', 'update'])
      expect(query).toContain(`has_any_column_privilege('anon', c.oid, '${privilege}')`);
    expect(query).toContain("has_table_privilege('anon', c.oid, 'delete')");
  });
});
