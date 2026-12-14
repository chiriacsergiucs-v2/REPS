#!/usr/bin/env node
// `pnpm docs:check` (QG-11): runs every documentation check, in parallel, and reports every failure in one pass
// instead of stopping at the first (D-724). A stale generated file is fixed with `pnpm docs:generate`.
import { spawn } from 'node:child_process';
import { pathToFileURL } from 'node:url';

export const CHECKS = [
  ['scripts/check-docs.mjs'],
  ['scripts/check-features.mjs'],
  ['scripts/check-feature-defaults.mjs'],
  ['scripts/check-refs.mjs'],
  ['scripts/build-dashboard.mjs', '--check'],
  ['scripts/build-integrated.mjs', '--check'],
  ['scripts/build-scope.mjs', '--check'],
  ['scripts/check-coverage.mjs'],
  ['scripts/check-work-packages.mjs'],
  ['scripts/check-ledgers.mjs'],
  ['scripts/check-workspace-traceability.mjs'],
  ['scripts/check-flow05.mjs'],
  ['scripts/check-fb-citations.mjs'],
];

function run(args) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '';
    child.stdout.on('data', (d) => (out += d));
    child.stderr.on('data', (d) => (out += d));
    child.on('error', (e) => resolve({ args, code: 1, out: String(e) }));
    child.on('close', (code) => resolve({ args, code: code ?? 1, out }));
  });
}

// Runs every check; returns the failed ones. Output is printed in list order whatever the finishing order.
export async function runAll(checks = CHECKS, print = (s) => process.stdout.write(s)) {
  const results = await Promise.all(checks.map(run));
  for (const r of results) print(r.out.endsWith('\n') || !r.out ? r.out : `${r.out}\n`);
  return results.filter((r) => r.code !== 0);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const failed = await runAll();
  if (failed.length) {
    console.error(
      `docs:check: ${failed.length} of ${CHECKS.length} failed: ${failed.map((r) => r.args.join(' ')).join('; ')}`,
    );
    if (failed.some((r) => r.args.includes('--check')))
      console.error('docs:check: run `pnpm docs:generate`, then re-run');
    process.exit(1);
  }
  console.log(`docs:check: all ${CHECKS.length} passed`);
}
