// Task 59 (WP-082, T-207 steps 1-2 and 5): scripts/ops/rollback-preflight.mjs over a fixture repository. It prints the
// first-parent tip and predecessor, accepts the full sha on main and refuses a short sha, an empty input and a sha not
// on main; exit 1 when a case differs. No network: git only.
import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';

const SCRIPT = resolve('scripts/ops/rollback-preflight.mjs');
const root = mkdtempSync(join(tmpdir(), 'reps-preflight-'));
const repo = join(root, 'repo');
const env = {
  ...process.env,
  GIT_AUTHOR_NAME: 'Test',
  GIT_AUTHOR_EMAIL: 'test@example.test',
  GIT_COMMITTER_NAME: 'Test',
  GIT_COMMITTER_EMAIL: 'test@example.test',
};
const git = (...args: string[]) => execFileSync('git', args, { cwd: repo, env, encoding: 'utf8' }).trim();
const run = (cwd: string, extraEnv: Record<string, string> = {}, ...args: string[]) =>
  spawnSync('node', [SCRIPT, ...args], { cwd, env: { ...env, ...extraEnv }, encoding: 'utf8' });

let tip = '';
let previous = '';
let sideCommit = '';

beforeAll(() => {
  mkdirSync(repo);
  git('init', '-q', '-b', 'main');
  git('commit', '-q', '--allow-empty', '-m', 'one');
  git('checkout', '-q', '-b', 'side');
  git('commit', '-q', '--allow-empty', '-m', 'side work');
  sideCommit = git('rev-parse', 'HEAD');
  git('checkout', '-q', 'main');
  git('commit', '-q', '--allow-empty', '-m', 'two');
  previous = git('rev-parse', 'HEAD');
  git('merge', '-q', '--no-ff', '-m', 'merge side', 'side');
  tip = git('rev-parse', 'HEAD');
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

describe('Task 59 rollback-preflight', () => {
  test('prints the first-parent tip and predecessor, not the side commit, and exits 0', () => {
    const out = run(repo, {}, 'main');
    expect(out.status).toBe(0);
    expect(out.stdout).toContain(`N (tip):      ${tip}`);
    expect(out.stdout).toContain(`P (previous): ${previous}`);
    expect(out.stdout).toContain(`gh workflow run deploy.yml -f sha=${previous}`);
    expect(out.stdout).not.toContain(sideCommit);
  });

  test('the full sha on main is accepted; a short sha, an empty input and a sha not on main are refused', () => {
    const lines = run(repo, {}, 'main').stdout.split('\n');
    const line = (label: string) => lines.find((l) => l.includes(label)) ?? '';
    expect(line('P, full sha on main')).toMatch(/^ {2}as expected: .* -> accepted/);
    expect(line('short sha')).toMatch(/^ {2}as expected: .* -> refused/);
    expect(line('empty input')).toMatch(/^ {2}as expected: .* -> refused/);
    expect(line('sha not on main')).toMatch(/^ {2}as expected: .* -> refused/);
    expect(lines.filter((l) => l.includes('UNEXPECTED'))).toEqual([]);
  });

  test('a repository with fewer than two first-parent commits exits 1', () => {
    const single = join(root, 'single');
    mkdirSync(single);
    execFileSync('git', ['init', '-q', '-b', 'main'], { cwd: single, env });
    execFileSync('git', ['commit', '-q', '--allow-empty', '-m', 'only'], { cwd: single, env });
    const out = run(single, {}, 'main');
    expect(out.status).toBe(1);
    expect(out.stderr).toContain('fewer than two first-parent commits');
  });

  test('exit 1 when a case differs: a predecessor that is not a full sha makes the full-sha case refused', () => {
    // A git stand-in answers the log with two short ids; the guard then refuses what the script expects accepted.
    const bin = join(root, 'bin');
    mkdirSync(bin);
    const fake = join(bin, 'git');
    writeFileSync(
      fake,
      '#!/bin/sh\nif [ "$1" = "log" ]; then printf "%s\\n%s\\n" abcdef1 abcdef0; exit 0; fi\nexit 1\n',
    );
    chmodSync(fake, 0o755);
    const out = run(repo, { PATH: `${bin}:${process.env.PATH ?? ''}` }, 'main');
    expect(out.status).toBe(1);
    expect(out.stdout).toContain('UNEXPECTED: P, full sha on main -> refused');
  });
});
