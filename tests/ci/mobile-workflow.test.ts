// Task 715 (D-729 catch-up for Task 706): the `mobile` output and the S4 mobile steps of .github/workflows/ci.yml, read as
// text like tests/ci/deploy-workflow.test.ts (no YAML parser dependency).
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';

const ci = readFileSync('.github/workflows/ci.yml', 'utf8');
const jobBlock = (text: string, job: string) => {
  const start = text.indexOf(`\n  ${job}:\n`);
  expect(start, `job ${job} exists`).toBeGreaterThan(-1);
  const next = text.slice(start + 1).search(/\n {2}[\w-]+:\n/);
  return next === -1 ? text.slice(start) : text.slice(start, start + 1 + next);
};
const changes = jobBlock(ci, 'changes');
const verify = jobBlock(ci, 'verify');
// The S4 mobile steps of `verify`, and the job's own header.
const mobile = verify.slice(verify.indexOf('# S4 mobile.'), verify.indexOf('# S4 dashboard build.'));
const header = verify.slice(0, verify.indexOf('    steps:\n'));

describe('Task 706 ci.yml mobile output and steps', () => {
  test('P: the changes job exposes the mobile output from the matcher step', () => {
    expect(changes).toContain('mobile: ${{ steps.match.outputs.mobile }}');
    expect(changes).toContain('echo "mobile=$mobile" >> "$GITHUB_OUTPUT"');
  });

  test('P: the mobile output defaults to true and only the matcher can make it false', () => {
    expect(changes).toMatch(/\n\s+mobile=true\n/); // the default, before any diff is read
    // A matcher or git error leaves the default; anything other than exactly `false` becomes `true`.
    expect(changes).toContain('[ "$mobile" = false ] || mobile=true');
    expect(changes).toContain('node scripts/ci/impact-matcher.mjs --mobile "$EVENT" "$RELEASE" "$main_safe"');
    expect(changes.match(/\bmobile=false\b/g) ?? []).toEqual([]);
    const defaultAt = changes.search(/\n\s+mobile=true\n/);
    expect(defaultAt).toBeLessThan(changes.indexOf('--mobile'));
  });

  test('P: each step is skipped only by a `false` verdict, after `changes`', () => {
    expect(verify).toContain('needs: [changes]');
    const conditions = mobile.match(/^ {8}if: .+$/gm) ?? [];
    expect(conditions).toHaveLength(6);
    for (const condition of conditions) expect(condition).toContain("needs.changes.outputs.mobile != 'false'");
  });

  test('P: the job sets EXPO_NO_TELEMETRY and runs the config check, the tokens check and the export', () => {
    expect(header).toMatch(/env:\n(?:\s+#[^\n]*\n)*\s+EXPO_NO_TELEMETRY: '1'/);
    expect(mobile).toContain('run: pnpm check:mobile');
    expect(mobile).toContain('run: pnpm tokens:check');
    expect(mobile).toContain('run: pnpm mobile:export');
  });

  test('P: the job runs the jest-expo unit tests of apps/mobile (Task 715)', () => {
    expect(mobile).toContain('run: pnpm --filter @reps/mobile run test');
  });

  test('N: the job has no secrets reference and no Expo or EAS login', () => {
    expect(verify).not.toMatch(/secrets\./);
    expect(verify).not.toMatch(/EXPO_TOKEN|eas (?:login|build|submit)|expo login/);
    expect(header).toContain('contents: read');
    expect(header).not.toMatch(/:\s*write\b/);
  });
});
