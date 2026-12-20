#!/usr/bin/env node
// Id uniqueness against main (QG-11, T-219; WP-013). An id is "defined" where check-refs.mjs defines it: at the start
// of a table row, of a list item or in a heading of a docs file; ADRs by their file names; features and work packages
// by the JSON registers. An id that this branch defines for the first time (absent at the merge base) collides when
// origin/main also defined it for the first time since the merge base, with a different definition.
// Usage: node scripts/check-ids.mjs [--no-fetch]. Without --no-fetch it runs `git fetch origin main`; offline it falls
// back to the last fetched origin/main and says so. A negative self-test runs first, on in-memory fixtures.
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { isMain } from './lib/is-main.mjs';

export const FAMILIES = {
  AC: /AC-F\d{3}-\d{2}/g,
  BR: /BR-\d{3}/g,
  TV: /TV-\d{3}/g,
  OPEN: /OPEN-\d{3}/g,
  SCR: /SCR-\d{3}/g,
  UIAC: /UIAC-SCR\d{3}-\d{2}/g,
  CMP: /CMP-\d{3}/g,
  T: /\bT-\d{3}\b/g,
  TH: /TH-\d{3}/g,
  QG: /QG-\d{2}/g,
  RISK: /RISK-\d{3}/g,
  WP: /WP-\d{3}/g,
  D: /\bD-\d{3}\b/g,
  KA: /KA-\d{3}/g,
  LEG: /LEG-\d{2}/g,
  GAP: /GAP-\d{3}/g,
  G: /\bG-\d{3}\b/g,
  OD: /\bOD-\d\b/g,
};
// Same definition positions as check-refs.mjs.
const defRe = (re) =>
  new RegExp(
    `(?:^\\|\\s*\\**|^\\s*[-*]\\s+\\**|\\*\\*(?=[A-Z]+-[A-Z0-9-]+ [A-Z][a-zA-Z]+\\*\\*)|^(?=[A-Z]+-[A-Z0-9-]+ is not assigned)|^#+\\s+.*?)(${re.source})`,
    'gm',
  );
// Files that propose or embed ids rather than define them (as in check-refs.mjs).
export const isScanned = (p) =>
  p.startsWith('docs/') &&
  (p.endsWith('.md') || p.endsWith('.json')) &&
  !p.startsWith('docs/baseline/') &&
  !p.startsWith('docs/apf/Reps-V1-APF') &&
  !p.startsWith('docs/flow-09/review-pass-') &&
  p !== 'docs/flow-09/integrated-baseline-draft.md';

/** @param {Record<string,string>} files path → text. Returns Map id → Set of "path: definition line". */
export function definitions(files) {
  const defs = new Map();
  const add = (id, where) => (defs.get(id) ?? defs.set(id, new Set()).get(id)).add(where);
  for (const [path, text] of Object.entries(files)) {
    const adr = path.match(/^docs\/adr(?:-done)?\/(ADR-0\d{2})/);
    if (adr) add(adr[1], path);
    if (path === 'docs/flow-02/features.json' || path === 'docs/flow-07/work-packages.json') {
      for (const item of JSON.parse(text)) add(item.id, `${path}: ${JSON.stringify(item).slice(0, 200)}`);
      continue;
    }
    if (!path.endsWith('.md')) continue;
    const lines = text.split('\n');
    lines.forEach((line) => {
      for (const re of Object.values(FAMILIES))
        for (const m of line.matchAll(defRe(re))) add(m[1], `${path}: ${line.trim().slice(0, 200)}`);
    });
  }
  return defs;
}

/** Ids new on the branch and new on main since the base, defined differently on each side. */
export function collisions(tree, base, main) {
  const out = [];
  for (const [id, where] of tree) {
    if (base.has(id) || !main.has(id)) continue;
    const a = [...where].sort().join('\n');
    const b = [...main.get(id)].sort().join('\n');
    if (a !== b) out.push({ id, branch: [...where], main: [...main.get(id)] });
  }
  return out.sort((x, y) => x.id.localeCompare(y.id));
}

function selfTest() {
  const base = { 'docs/r.md': '| D-001 | old |\n' };
  const main = { 'docs/r.md': '| D-001 | old |\n| D-002 | added on main |\n' };
  const clash = { 'docs/r.md': '| D-001 | old |\n| D-002 | added on the branch |\n' };
  const clean = { 'docs/r.md': '| D-001 | old |\n| D-003 | added on the branch |\n' };
  const same = main; // the same commit on both sides is not a collision
  const run = (t) => collisions(definitions(t), definitions(base), definitions(main)).map((c) => c.id);
  const adrMain = { 'docs/adr/ADR-023-a.md': '' };
  const adrBranch = { 'docs/adr/ADR-023-b.md': '' };
  const problems = [];
  if (JSON.stringify(run(clash)) !== '["D-002"]') problems.push('a row id added on both sides was not reported');
  if (run(clean).length) problems.push('a fresh id was reported as a collision');
  if (run(same).length) problems.push('an identical definition was reported as a collision');
  if (collisions(definitions(adrBranch), definitions({}), definitions(adrMain)).length !== 1)
    problems.push('an ADR number taken by two files was not reported');
  return problems;
}

const git = (...args) =>
  execFileSync('git', args, { encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'pipe'] });
function filesAt(ref) {
  const paths = git('ls-tree', '-r', '--name-only', ref, '--', 'docs').split('\n').filter(isScanned);
  return Object.fromEntries(paths.map((p) => [p, git('show', `${ref}:${p}`)]));
}
function filesInTree() {
  const walk = (d) =>
    readdirSync(d).flatMap((n) => {
      const p = join(d, n);
      return statSync(p).isDirectory() ? walk(p) : [p];
    });
  return Object.fromEntries(
    walk('docs')
      .filter(isScanned)
      .map((p) => [p, readFileSync(p, 'utf8')]),
  );
}

function main() {
  const problems = selfTest();
  if (problems.length) {
    console.error(problems.map((p) => `FAIL self-test: ${p}`).join('\n'));
    process.exit(1);
  }
  if (!process.argv.includes('--no-fetch')) {
    try {
      execFileSync('git', ['fetch', '--quiet', 'origin', 'main'], { stdio: 'ignore', timeout: 30000 });
    } catch {
      console.warn('ids: fetch failed (offline?); using the last fetched origin/main');
    }
  }
  let mainSha, baseSha;
  try {
    mainSha = git('rev-parse', '--verify', 'origin/main^{commit}').trim();
  } catch {
    console.error('FAIL ids: no origin/main ref; fetch it (git fetch origin main)');
    process.exit(1);
  }
  try {
    baseSha = git('merge-base', 'HEAD', mainSha).trim();
  } catch {
    console.error('FAIL ids: no merge base with origin/main; fetch the full history (CI: fetch-depth 0)');
    process.exit(1);
  }
  const found = collisions(definitions(filesInTree()), definitions(filesAt(baseSha)), definitions(filesAt(mainSha)));
  if (found.length) {
    for (const c of found)
      console.error(
        `FAIL ${c.id} is new on this branch and on origin/main:\n  branch: ${c.branch.join('\n          ')}\n  main:   ${c.main.join('\n          ')}`,
      );
    console.error('Renumber the branch ids (the next free number is after the highest on origin/main).');
    process.exit(1);
  }
  console.log(
    `ids: self-test passed; no collision with origin/main ${mainSha.slice(0, 7)} (merge base ${baseSha.slice(0, 7)})`,
  );
}

if (isMain(import.meta.url)) main();
