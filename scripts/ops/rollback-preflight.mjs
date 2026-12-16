#!/usr/bin/env node
// Rollback rehearsal preflight (Task 59, WP-082; docs/runbooks/rollback.md). Read-only and offline: it needs only a git
// checkout. It names the two shas of rehearsal T-207 step 1-2 (main tip N and its first-parent predecessor P) and
// runs the rollback guard's own decision function (scripts/ci/deploy-guard.mjs checkRollback) on the negative cases of
// step 5 that git alone can decide. It does not call GitHub, never dispatches a workflow and proves nothing about
// staging: whether `verify` was green on P and whether the environments exist stay owner/hosted checks.
// Usage: node scripts/ops/rollback-preflight.mjs [ref, default origin/main]
import { execFileSync } from 'node:child_process';
import { checkRollback } from '../ci/deploy-guard.mjs';

const ref = process.argv[2] ?? 'origin/main';
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
const isAncestor = (sha) => {
  try {
    execFileSync('git', ['merge-base', '--is-ancestor', sha, ref], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
};
const compareStatus = (sha) => (!/^[0-9a-f]{40}$/.test(sha) ? 'invalid' : isAncestor(sha) ? 'ahead' : 'diverged');

const [tip, previous] = git('log', '--first-parent', '--format=%H', '-n', '2', ref).split('\n');
if (!tip || !previous) {
  console.error(`rollback-preflight: ${ref} has fewer than two first-parent commits`);
  process.exit(1);
}
console.log(`T-207 shas on ${ref} today (read them again on the day; main moves):`);
console.log(`  N (tip):      ${tip}`);
console.log(`  P (previous): ${previous}`);
console.log(`  dispatch:     gh workflow run deploy.yml -f sha=${previous}`);
console.log('guard decision on git facts alone (verify result assumed success, not checked here):');

const cases = [
  ['P, full sha on main', previous, true],
  ['short sha', previous.slice(0, 7), false],
  ['empty input', '', false],
  ['sha not on main', '0'.repeat(40), false],
];
let bad = 0;
for (const [label, sha, expected] of cases) {
  const { ok, reason } = checkRollback({ sha, compareStatus: compareStatus(sha), verifyConclusions: ['success'] });
  const pass = ok === expected;
  if (!pass) bad += 1;
  console.log(`  ${pass ? 'as expected' : 'UNEXPECTED'}: ${label} -> ${ok ? 'accepted' : 'refused'} (${reason})`);
}
console.log(
  'not checked here: green verify on P, GitHub environments, staging settings, the staging smoke (G-105, G-106).',
);
process.exit(bad === 0 ? 0 : 1);
