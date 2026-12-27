// Audit batch B029 (P2-22, P2-23): workflow shape. The Pages build job runs third-party code with a read-only token and
// only `deploy` can publish; the rollback approval step fails unless the production variable REPS_ENVIRONMENT is set.
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';

const pages = readFileSync('.github/workflows/pages.yml', 'utf8');
const deploy = readFileSync('.github/workflows/deploy.yml', 'utf8');
const jobBlock = (text: string, job: string) => {
  const start = text.indexOf(`\n  ${job}:\n`);
  expect(start, `job ${job}`).toBeGreaterThan(-1);
  const next = text.slice(start + 1).search(/\n {2}[\w-]+:\n/);
  return next === -1 ? text.slice(start) : text.slice(start, start + 1 + next);
};

describe('P2-22 pages.yml', () => {
  test('the workflow default token is read-only', () => {
    expect(pages).toMatch(/\npermissions:\n {2}contents: read\njobs:\n/);
    expect(pages).not.toContain('write-all');
  });

  test('the build job has no write token and no environment', () => {
    const build = jobBlock(pages, 'build');
    expect(build).toContain('pnpm build');
    expect(build).not.toMatch(/^\s*permissions:/m);
    expect(build).not.toMatch(/:\s*write\b/);
    expect(build).not.toMatch(/^\s*environment:/m);
  });

  test('the job that can publish runs no install and no build', () => {
    const publish = jobBlock(pages, 'deploy');
    expect(publish).toContain('pages: write');
    expect(publish).toContain('id-token: write');
    expect(publish).not.toMatch(/actions\/setup|\bpnpm\b|\bnpm\b|\bnpx\b/);
  });
});

describe('P2-23 deploy.yml rollback approval', () => {
  const approve = () => jobBlock(deploy, 'approve');
  const script = () => {
    const [, body] = approve().split(/\n {8}run: \|\n/);
    return (body ?? '').replace(/^ {10}/gm, '');
  };
  const run = (env: Record<string, string>) =>
    spawnSync('bash', ['-eo', 'pipefail', '-c', script()], { env: { PATH: process.env.PATH ?? '', ...env } }).status;

  test('the variable is read from vars in the production environment', () => {
    expect(approve()).toContain('environment: production');
    expect(approve()).toContain('REPS_ENVIRONMENT: ${{ vars.REPS_ENVIRONMENT }}');
  });

  test('the step fails without REPS_ENVIRONMENT or with another value, and passes with production', () => {
    expect(script()).toContain('REPS_ENVIRONMENT');
    expect(run({ SHA: 'abc' })).toBe(1);
    expect(run({ SHA: 'abc', REPS_ENVIRONMENT: '' })).toBe(1);
    expect(run({ SHA: 'abc', REPS_ENVIRONMENT: 'staging' })).toBe(1);
    expect(run({ SHA: 'abc', REPS_ENVIRONMENT: 'production' })).toBe(0);
  });
});
