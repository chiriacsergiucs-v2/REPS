// Audit batch B041 (P1-79, P6-14, P6-15, P6-17, P6-27): the workflow text and the verified check.
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { checkVerified } from '../../scripts/ci/deploy-guard.mjs';
import { CHECKS, GATE, runAll } from '../../scripts/ci/static-checks.mjs';

const workflow = (name: string) => readFileSync(`.github/workflows/${name}`, 'utf8');
const ci = workflow('ci.yml');

describe('B041 workflow steps', () => {
  test('P1-79 T-205 gets the production level from a variable', () => {
    expect(workflow('db-migrate.yml')).toContain('PRODUCTION_MIGRATION_LEVEL: ${{ vars.PRODUCTION_MIGRATION_LEVEL }}');
  });

  test('P6-14 the log-marker scan follows the integration tests and includes their report', () => {
    const scan = ci.indexOf('scan-log-markers.sh');
    expect(ci.indexOf('pnpm test:integration --reporter')).toBeGreaterThan(-1);
    expect(scan).toBeGreaterThan(ci.indexOf('pnpm test:integration --reporter'));
    expect(ci).toContain('files+=(reports/integration.log reports/integration.json)');
  });

  test('P6-15 CI runs the agent-file check', () => {
    expect(CHECKS.agent_files).toBe('node .claude/scripts/check-agent-files.mjs');
    expect(workflow('post-merge.yml')).toContain('run: node .claude/scripts/check-agent-files.mjs');
  });

  test('S0 holds every static check, and one failure or a killed check fails it without hiding the others', async () => {
    expect(ci).toContain('run: node scripts/ci/static-checks.mjs --gate\n');
    expect(Object.keys(CHECKS)).toEqual(
      'format lint typecheck docs agent_files ids secrets licences audit workflows quarantine'.split(' '),
    );
    expect(GATE).toEqual('format lint typecheck secrets licences audit workflows'.split(' '));
    // What the gate leaves out runs after the merge (owner decision 2026-12-30).
    const later = Object.entries(CHECKS).filter(([name]) => !GATE.includes(name));
    for (const [, command] of later) expect(workflow('post-merge.yml')).toContain(`run: ${command}`);
    const lines: string[] = [];
    const checks = { good: 'echo fine', bad: 'echo broken; exit 3', killed: 'kill -9 $$' };
    expect(await runAll(checks, (line: string) => lines.push(line))).toEqual(['bad', 'killed']);
    expect(lines.join('\n')).toMatch(/fine[\s\S]*broken/);
    expect(await runAll({ good: 'true' }, () => {})).toEqual([]);
  });

  test('P6-27 the rollback caches the browser before installing it', () => {
    const deploy = workflow('deploy.yml');
    expect(deploy.indexOf('path: ~/.cache/ms-playwright')).toBeGreaterThan(-1);
    expect(deploy.indexOf('path: ~/.cache/ms-playwright')).toBeLessThan(deploy.indexOf('playwright install'));
  });

  test('P6-17 the EAS build waits for a verified sha', () => {
    const eas = workflow('eas-build.yml');
    expect(eas).toContain('needs: verified');
    expect(eas).toContain('deploy-guard.mjs --verified');
    expect(checkVerified({ sha: 'abc', verifyConclusions: ['failure'] }).ok).toBe(false);
    expect(checkVerified({ sha: 'abc', verifyConclusions: [] }).ok).toBe(false);
    expect(checkVerified({ sha: 'abc', verifyConclusions: ['success'] }).ok).toBe(true);
  });
});
