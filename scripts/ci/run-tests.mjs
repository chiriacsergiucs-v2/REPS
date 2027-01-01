#!/usr/bin/env node
// S1 and S2 of the CI `verify` job (owner request 2026-12-28). Usage: run-tests.mjs unit|ui [vitest options].
// Env: ALL_TESTS (the matcher's `--tests` verdict), BASE (the diff base), IMPACT. Only ALL_TESTS=false with a usable
// base narrows the run: `vitest related` on the changed files (what `--changed BASE` selects) together with the tests
// that read files (impact-matcher.mjs alwaysRunTests). Anything else runs the whole project.
import { execFileSync, spawnSync } from 'node:child_process';
import { isMain } from '../lib/is-main.mjs';
import { alwaysRunTests } from './impact-matcher.mjs';

export function vitestArgs(project, { allTests, base, impact }, diff, always) {
  if (allTests === 'false' && /^[0-9a-f]{40}$/.test(base ?? '')) {
    try {
      const files = [...new Set([...diff(base), ...always()])];
      return ['related', ...files, '--run', '--project', project, '--passWithNoTests'];
    } catch (error) {
      console.error(`run-tests: running everything: ${error}`);
    }
  }
  const args = ['run', '--project', project];
  // The dashboard's UI tests live in one folder (tests/ci/dashboard-ui-isolation.test.mjs).
  if (project === 'ui' && impact === 'dashboard') args.push('tests/ui/dashboard');
  if (project === 'ui' && impact === 'product') args.push('--exclude', 'tests/ui/dashboard/**');
  return args;
}

if (isMain(import.meta.url)) {
  const [project, ...options] = process.argv.slice(2);
  if (!['unit', 'ui'].includes(project)) {
    console.error('usage: run-tests.mjs unit|ui [vitest options]');
    process.exit(2);
  }
  const diff = (base) =>
    execFileSync('git', ['diff', '--name-only', '--no-renames', '--diff-filter=AM', base, 'HEAD'], { encoding: 'utf8' })
      .split('\n')
      .filter(Boolean);
  const env = { allTests: process.env.ALL_TESTS, base: process.env.BASE, impact: process.env.IMPACT };
  const base = vitestArgs(project, env, diff, alwaysRunTests);
  // Vitest refuses a flag given twice: the workflow and the related run both pass --passWithNoTests.
  const args = [...base, ...options.filter((option) => !(option === '--passWithNoTests' && base.includes(option)))];
  console.log(`vitest ${args.join(' ')}`);
  const result = spawnSync('pnpm', ['exec', 'vitest', ...args], { stdio: 'inherit' });
  process.exit(result.status ?? 1);
}
