// Task 710: clients handling of scripts/build-scope.mjs (`clients` in selection.json, the Clients section and
// `clients` / `clientAdditions` in the manifest). The script runs in a scratch copy of the docs it reads; the real
// docs/flow-10 files are never written.
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';

const ROOT = resolve(import.meta.dirname, '../..');
const SCRIPT = join(ROOT, 'scripts/build-scope.mjs');
const SOURCES = [
  'docs/apf/Reps-V1-APF.md',
  'docs/baseline/Reps-baseline.md',
  'docs/flow-02/features.json',
  'docs/flow-03/functional-specs.md',
  'docs/flow-03/decisions.md',
  'docs/flow-06/test-matrix.md',
  'docs/flow-07/work-packages.json',
];
type Selection = Record<string, unknown> & { additions?: Array<Record<string, unknown>> };
const real = JSON.parse(readFileSync(join(ROOT, 'docs/flow-10/selection.json'), 'utf8')) as Selection;

let scratch = '';
beforeAll(() => {
  scratch = mkdtempSync(join(tmpdir(), 'build-scope-'));
  for (const path of SOURCES) {
    mkdirSync(join(scratch, path, '..'), { recursive: true });
    cpSync(join(ROOT, path), join(scratch, path));
  }
  mkdirSync(join(scratch, 'docs/flow-10'), { recursive: true });
});
afterAll(() => rmSync(scratch, { recursive: true, force: true }));

function run(selection: Selection) {
  writeFileSync(join(scratch, 'docs/flow-10/selection.json'), JSON.stringify(selection));
  const result = spawnSync(process.execPath, [SCRIPT], { cwd: scratch, encoding: 'utf8' });
  const manifest = () => JSON.parse(readFileSync(join(scratch, 'docs/flow-10/scope-manifest.json'), 'utf8'));
  const markdown = () => readFileSync(join(scratch, 'docs/flow-10/scope-manifest.md'), 'utf8');
  return { status: result.status, stderr: result.stderr, manifest, markdown };
}
const withoutClients = (): Selection => Object.fromEntries(Object.entries(real).filter(([key]) => key !== 'clients'));

describe('build-scope clients', () => {
  test('a selection without clients yields ["web"]', () => {
    const out = run({ ...withoutClients(), additions: (real.additions ?? []).filter((a) => !a.clients) });
    expect(out.status).toBe(0);
    expect(out.manifest().clients).toEqual(['web']);
    expect(out.manifest().clientAdditions).toEqual([]);
    expect(out.markdown()).toMatch(/## Clients\n\nweb\. The \d+ selected features/);
    expect(out.markdown()).not.toMatch(/added by C5 on 2026-12-16/);
  });

  test('["android"] alone exits 1 with the clients message', () => {
    const out = run({ ...real, clients: ['android'] });
    expect(out.status).toBe(1);
    expect(out.stderr).toContain('scope: clients must be web plus any of android, ios; got ["android"]');
  });

  test('an unknown client exits 1 with the clients message', () => {
    const out = run({ ...real, clients: ['web', 'windows'] });
    expect(out.status).toBe(1);
    expect(out.stderr).toContain('scope: clients must be web plus any of android, ios; got ["web","windows"]');
  });

  test('a clients addition is listed in the manifest JSON and markdown', () => {
    const addition = real.additions?.find((a) => Array.isArray(a.clients));
    expect(addition).toBeDefined();
    const out = run(real);
    expect(out.status).toBe(0);
    expect(out.manifest().clients).toEqual(['web', 'android', 'ios']);
    expect(out.manifest().clientAdditions).toEqual([
      {
        clients: addition?.clients,
        approvedOn: addition?.approvedOn,
        changeClass: addition?.changeClass,
        adr: addition?.adr,
      },
    ]);
    expect(out.markdown()).toContain('web, android, ios. The');
    expect(out.markdown()).toContain(
      `- ${(addition?.clients as string[]).join(', ')}: added by ${addition?.changeClass} on ${addition?.approvedOn} (${addition?.adr}).`,
    );
  });
});
