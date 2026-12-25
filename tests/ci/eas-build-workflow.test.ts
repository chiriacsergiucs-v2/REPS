// Task 718: .github/workflows/eas-build.yml, read as text like tests/ci/mobile-workflow.test.ts, and the lint rules that
// keep the Expo token and the EAS CLI inside that one file.
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { EAS_WORKFLOW, lintWorkflow } from '../../scripts/ci/check-workflows.mjs';

const eas = readFileSync(EAS_WORKFLOW, 'utf8');

describe('Task 718 eas-build.yml', () => {
  test('P: runs only on workflow_dispatch with platform and profile choices', () => {
    expect(eas).toMatch(/^on:\n {2}workflow_dispatch:\n/m);
    expect(eas).not.toMatch(/^ {2}(?:push|pull_request|schedule|workflow_run):/m);
    expect(eas).toContain('options: [ios, android, all]');
    expect(eas).toContain('options: [development, preview, production]');
  });

  test('P: least privilege, protected environment, no telemetry', () => {
    expect(eas).toMatch(/^permissions:\n {2}contents: read\n/m);
    expect(eas).toContain('environment: mobile-build');
    expect(eas).toContain("EXPO_NO_TELEMETRY: '1'");
  });

  test('P: EXPO_TOKEN is the only secret, checked first, and never echoed', () => {
    expect([...new Set([...eas.matchAll(/secrets\.([A-Z_]+)/g)].map((m) => m[1]))]).toEqual(['EXPO_TOKEN']);
    expect(eas.indexOf('EXPO_TOKEN" ]')).toBeLessThan(eas.indexOf('actions/checkout'));
    expect(eas).not.toMatch(/echo[^\n]*\$EXPO_TOKEN|set -x/);
  });

  test('P: the checks run before the pinned, non-waiting build', () => {
    const at = (s: string) => eas.indexOf(s);
    expect(at('pnpm check:mobile')).toBeGreaterThan(-1);
    expect(at('pnpm tokens:check')).toBeGreaterThan(at('pnpm check:mobile'));
    expect(at('pnpm exec eas build')).toBeGreaterThan(at('pnpm tokens:check'));
    expect(readFileSync('pnpm-lock.yaml', 'utf8')).toMatch(/^ {6}eas-cli:\n {8}specifier: \d+\.\d+\.\d+\n/m);
    expect(eas).toContain('--non-interactive --no-wait');
  });

  test('N: no other workflow mentions the Expo token or an EAS command', () => {
    for (const name of readdirSync('.github/workflows').filter((n) => n.endsWith('.yml'))) {
      if (name === 'eas-build.yml') continue;
      const text = readFileSync(`.github/workflows/${name}`, 'utf8');
      expect(lintWorkflow(name, text, { isWorkflow: true }), name).toEqual([]);
      expect(text).not.toMatch(/EXPO_TOKEN|eas-cli/);
    }
  });

  test('N: the lint rejects a push trigger and an extra secret in the EAS workflow', () => {
    expect(lintWorkflow(EAS_WORKFLOW, eas, { isWorkflow: true })).toEqual([]);
    const pushed = eas.replace('on:\n  workflow_dispatch:', 'on:\n  push:\n  workflow_dispatch:');
    expect(lintWorkflow(EAS_WORKFLOW, pushed, { isWorkflow: true }).join()).toContain('workflow_dispatch only');
    const other = `${eas}\n# x\n      - env:\n          K: \${{ secrets.OTHER }}\n`;
    expect(lintWorkflow(EAS_WORKFLOW, other, { isWorkflow: true }).join()).toContain('only secret');
  });
});
