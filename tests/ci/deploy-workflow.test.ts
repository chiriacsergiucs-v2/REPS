// WP-080 deploy workflows (ADR-019, QG-14): shape checks the generic workflow lint does not make. Text-level, like
// scripts/ci/check-workflows.mjs (no YAML parser dependency).
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';

const deploy = readFileSync('.github/workflows/deploy.yml', 'utf8');
const migrate = readFileSync('.github/workflows/db-migrate.yml', 'utf8');
const onBlock = (text: string) => text.slice(text.indexOf('\non:'), text.indexOf('\npermissions:'));
const jobBlock = (text: string, job: string) => {
  const start = text.indexOf(`\n  ${job}:\n`);
  const next = text.slice(start + 1).search(/\n {2}[\w-]+:\n/);
  return next === -1 ? text.slice(start) : text.slice(start, start + 1 + next);
};

describe('WP-080 deploy.yml', () => {
  test('G-124: the staging browser smoke runs only for a manual rollback while E2E is paused', () => {
    const smoke = deploy.slice(
      deploy.indexOf('- name: Install the Playwright browser'),
      deploy.indexOf('run: pnpm test:e2e'),
    );
    expect(smoke.match(/if: needs\.guard\.outputs\.mode == 'rollback'/g)).toHaveLength(2);
    expect(deploy).toContain('run: pnpm test:e2e');
  });
  test('N: runs only after CI on main or by a manual rollback, never on pull_request or push', () => {
    const on = onBlock(deploy);
    expect(on).toContain('workflow_run:');
    expect(on).toMatch(/workflows: \[CI\]/);
    expect(on).toMatch(/branches: \[main\]/);
    expect(on).toContain('workflow_dispatch:');
    expect(on).not.toMatch(/\bpull_request\b|\bpush:/);
  });
  test('P: the rollback input is a required sha checked by the guard, passed through env (no script injection)', () => {
    expect(onBlock(deploy)).toMatch(/sha:\n\s+description: Rollback[\s\S]*required: true/);
    expect(deploy).toContain('ROLLBACK_SHA: ${{ inputs.sha }}');
    expect(deploy).not.toMatch(/run:[^\n]*\$\{\{\s*inputs\./);
  });
  test('P: a rollback waits for the production environment approval', () => {
    const approve = jobBlock(deploy, 'approve');
    expect(approve).toContain('environment: production');
    expect(approve).toContain("needs.guard.outputs.mode == 'rollback'");
    expect(jobBlock(deploy, 'staging')).toContain("needs.approve.result == 'success'");
  });
  test('N: the guard job has no environment and reads no secret', () => {
    const guard = jobBlock(deploy, 'guard');
    expect(guard).not.toContain('environment:');
    expect(guard).not.toContain('secrets.');
  });
  test('P: migrations come before the client, of the same sha, in staging only', () => {
    expect(jobBlock(deploy, 'migrate')).toContain('environment: staging');
    // The called workflow reads REPS_DB_URL from the staging environment only when the caller passes secrets
    // (Deploy run 48422776933: "secret REPS_DB_URL is not set" with the secret stored).
    expect(jobBlock(deploy, 'migrate')).toContain('secrets: inherit');
    expect(jobBlock(deploy, 'staging')).toMatch(/needs: \[guard, approve, migrate\]/);
    expect(jobBlock(deploy, 'staging')).toContain('ref: ${{ needs.guard.outputs.sha }}');
    expect(deploy).not.toMatch(/environment: production\n[\s\S]*secrets\./);
  });
  test('P: Pages is published only after a successful main deploy, and only from here', () => {
    const publish = jobBlock(deploy, 'publish');
    expect(publish).toContain("needs.guard.outputs.mode == 'main' && needs.staging.result == 'success'");
    expect(publish).toContain('gh workflow run pages.yml');
    const pages = readFileSync('.github/workflows/pages.yml', 'utf8');
    expect(onBlock(pages)).not.toContain('workflow_run');
    expect(pages).toContain('deploy-guard.mjs --tip');
  });
  test('P: settings fail closed before any use', () => {
    expect(jobBlock(deploy, 'staging')).toContain('staging-checks.mjs settings build');
    expect(jobBlock(deploy, 'staging')).toContain('staging-checks.mjs health');
  });
});

describe('WP-080 db-migrate.yml', () => {
  test('N: callable only from another workflow', () => {
    const on = onBlock(migrate);
    expect(on).toContain('workflow_call:');
    expect(on).not.toMatch(/\bpull_request\b|\bpush:|workflow_dispatch/);
  });
  test('N: refuses any environment but staging (production migrations are WP-090)', () => {
    expect(migrate).toMatch(/if \[ "\$TARGET" != staging \]/);
  });
  test('P: settings, health, dry run, push, then the hosted list equals the files', () => {
    const order = [
      'staging-checks.mjs settings migrate',
      'staging-checks.mjs health',
      'db push --db-url "$REPS_DB_URL" --dry-run',
      'db push --db-url "$REPS_DB_URL" --yes',
      'check-migrations.sh remote',
      'staging-checks.mjs t205',
    ].map((s) => migrate.indexOf(s));
    expect(order.every((i) => i > 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });
  test('N: the connection string is passed through env only, never interpolated into a command', () => {
    expect(migrate).not.toMatch(/run:[^\n]*\$\{\{\s*secrets\./);
  });
});
