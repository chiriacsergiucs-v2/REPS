#!/usr/bin/env node
// Local test run for a change (owner decision 2027-01-01, D-737): only the tests of the changed areas, never the whole
// suite. `vitest related` follows imports through <App>, so one screen selects most UI files. CI covers the rest.
// Usage: pnpm test:changed [changed files]. Without files: the diff against origin/main plus untracked files.
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path/posix';
import { isMain } from './lib/is-main.mjs';

const TEST = /\.test\.(?:tsx?|mjs)$/;
const SOURCE = /\.(?:[cm]?[jt]sx?|css)$/;
const AREA = [
  /^apps\/web\/src\/domains\/([a-z]+)\//,
  /^packages\/domain-([a-z]+)\//,
  /^apps\/web\/src\/app\/(?:routes|screens)-([a-z]+)\./,
  /^packages\/i18n\/src\/ro-([a-z]+)[-.]/,
];

export function areaOf(file) {
  return AREA.map((re) => re.exec(file)?.[1]).find(Boolean);
}

/** The test files for `changed`, and the changed sources that no local test covers. */
export function selectTests(changed, tests, read) {
  const picked = new Set(changed.filter((f) => tests.includes(f)));
  const left = [];
  const imports = new Map(
    tests.map((test) => [
      test,
      [...read(test).matchAll(/(?:from\s+|import\()['"](\.[^'"]+)['"]/g)].map((m) => join(dirname(test), m[1])),
    ]),
  );
  for (const file of changed) {
    if (!SOURCE.test(file) || TEST.test(file)) continue;
    const area = areaOf(file);
    const own = area && new RegExp(`^tests/(?:(?:find-it|ui|domains)/${area}/|(?:find-it|ui)/${area}[-.])`);
    const hits = tests.filter((test) => own?.test(test) || imports.get(test).includes(file));
    if (hits.length === 0) left.push(file);
    hits.forEach((test) => picked.add(test));
  }
  return { tests: [...picked].sort(), left };
}

if (isMain(import.meta.url)) {
  const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).split('\n').filter(Boolean);
  const given = process.argv.slice(2);
  const changed = given.length
    ? given
    : [
        ...git('diff', '--name-only', '--no-renames', git('merge-base', 'origin/main', 'HEAD')[0]),
        ...git('ls-files', '--others', '--exclude-standard'),
      ];
  const all = readdirSync('tests', { recursive: true, encoding: 'utf8' })
    .map((f) => `tests/${f.replaceAll('\\', '/')}`)
    .filter((f) => TEST.test(f) && !/^tests\/(?:build|integration)\//.test(f));
  const { tests, left } = selectTests(
    changed.filter((f) => existsSync(f)),
    all,
    (f) => readFileSync(f, 'utf8'),
  );
  if (left.length) console.log(`left to CI (no local test): ${left.join(', ')}`);
  if (tests.length === 0) process.exit(0);
  console.log(`running ${tests.length} test files`);
  const result = spawnSync('pnpm', ['exec', 'vitest', 'run', ...tests], { stdio: 'inherit' });
  process.exit(result.status ?? 1);
}
