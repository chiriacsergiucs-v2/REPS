#!/usr/bin/env node
// Every static check at once (owner request 2026-12-30, CI speed). Each check runs whatever the others do, and all output is
// printed, so one run reports every failure. Exit 1 when any check fails.
// Usage: node scripts/ci/static-checks.mjs [--gate | name ...]. Default: all, for local use. `--gate`: S0 of the CI `verify`
// job; the others run after the merge (post-merge.yml, owner decision 2026-12-30).
import { spawn } from 'node:child_process';
import { isMain } from '../lib/is-main.mjs';

export const CHECKS = {
  format: 'pnpm format:check',
  lint: 'pnpm lint',
  typecheck: 'pnpm typecheck',
  docs: 'pnpm docs:check',
  agent_files: 'node .claude/scripts/check-agent-files.mjs', // WP-010, QG-11
  ids: 'pnpm check:ids', // id collisions against origin/main, WP-013
  secrets: 'pnpm scan:secrets:tracked', // T-177, QG-12
  licences: 'pnpm check:licences', // T-179, T-180
  audit: 'pnpm audit --audit-level high', // T-179
  workflows: 'pnpm check:workflows', // QG-14
  quarantine: 'pnpm check:quarantine', // QG-20
};

export const GATE = ['format', 'lint', 'typecheck', 'secrets', 'licences', 'audit', 'workflows'];

function run(name, command) {
  const started = Date.now();
  return new Promise((resolve) => {
    const child = spawn(command, { shell: true, stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '';
    child.stdout.on('data', (d) => (out += d));
    child.stderr.on('data', (d) => (out += d));
    child.on('error', (e) => (out += String(e)));
    // A check ended by a signal has no exit code: that is a failure.
    child.on('close', (code) => resolve({ name, code: code ?? 1, out, seconds: (Date.now() - started) / 1000 }));
  });
}

/**
 * Runs the checks together, prints each output as a log group, and returns the names that failed.
 * @param {Record<string, string>} checks
 * @param {(line: string) => void} print
 */
export async function runAll(checks = CHECKS, print = console.log) {
  const results = await Promise.all(Object.entries(checks).map(([name, command]) => run(name, command)));
  const failed = results.filter((r) => r.code !== 0);
  for (const r of results.filter((x) => x.code === 0)) print(`::group::ok ${r.name}\n${r.out}\n::endgroup::`);
  for (const r of failed) print(`FAILED ${r.name} (exit ${r.code}): ${checks[r.name]}\n${r.out}`);
  for (const r of results) print(`${r.code === 0 ? 'ok    ' : 'FAILED'} ${r.name} ${r.seconds.toFixed(1)}s`);
  return failed.map((r) => r.name);
}

if (isMain(import.meta.url)) {
  const args = process.argv.slice(2);
  const names = args[0] === '--gate' ? GATE : args;
  const unknown = names.filter((n) => !Object.hasOwn(CHECKS, n));
  if (unknown.length) {
    console.error(`static-checks: unknown check ${unknown.join(', ')}; known: ${Object.keys(CHECKS).join(', ')}`);
    process.exit(2);
  }
  const chosen = names.length ? Object.fromEntries(names.map((n) => [n, CHECKS[n]])) : CHECKS;
  const failed = await runAll(chosen);
  if (failed.length) console.error(`static-checks: failed: ${failed.join(', ')}`);
  process.exitCode = failed.length ? 1 : 0;
}
