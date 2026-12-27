// Audit batch B029 (P2-22, P2-23): the job that runs third-party code on Pages holds no write token, and a rollback
// fails closed when the production environment is not configured. Text-level like deploy-workflow.test.ts (no YAML
// parser dependency); the guard step's own script is run in bash.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';

const pages = readFileSync('.github/workflows/pages.yml', 'utf8');
const deploy = readFileSync('.github/workflows/deploy.yml', 'utf8');
const jobBlock = (text: string, job: string) => {
  const start = text.indexOf(`\n  ${job}:\n`);
  expect(start, job).toBeGreaterThan(-1);
  const next = text.slice(start + 1).search(/\n {2}[\w-]+:\n/);
  return next === -1 ? text.slice(start) : text.slice(start, start + 1 + next);
};

describe('P2-22 pages.yml', () => {
  test('only the deploy job can write, and it installs and builds nothing', () => {
    const top = pages.slice(pages.indexOf('\npermissions:'), pages.indexOf('\njobs:'));
    expect(top).toContain('contents: read');
    expect(top).not.toContain('write');
    const build = jobBlock(pages, 'build');
    expect(build).toContain('pnpm build');
    expect(build).not.toMatch(/permissions:|: write/);
    const publish = jobBlock(pages, 'deploy');
    expect(publish).toContain('pages: write');
    expect(publish).not.toMatch(/pnpm|actions\/setup/);
  });
});

describe('P2-23 the rollback approval step', () => {
  const approve = jobBlock(deploy, 'approve');
  const script = approve.slice(approve.indexOf('run: |') + 'run: |'.length);

  const run = (value: string | undefined) => {
    const env: NodeJS.ProcessEnv = { PATH: process.env.PATH, SHA: 'abc' };
    if (value !== undefined) env.REPS_ENVIRONMENT = value;
    return () => execFileSync('bash', ['-c', script], { env, stdio: 'pipe' });
  };

  test('runs in the production environment and reads the variable stored only there', () => {
    expect(approve).toContain('environment: production');
    expect(approve).toContain('REPS_ENVIRONMENT: ${{ vars.REPS_ENVIRONMENT }}');
  });

  test('passes only for the value "production"', () => {
    expect(run('production')).not.toThrow();
    for (const value of [undefined, '', 'staging']) expect(run(value)).toThrow();
  });
});
