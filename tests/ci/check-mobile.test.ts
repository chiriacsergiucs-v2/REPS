// Task 715 (D-729 catch-up for Task 706): scripts/check-mobile.mjs run on the real apps/mobile files, and on a temporary
// copy with one fault each, exits 1 naming it. Beyond the checker's own self-test on synthetic fixtures.
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';

let root = '';

// The checker reads `apps/mobile` and `docs/runbooks/mobile-build.md` from the working directory; a copy has its own.
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'reps-mobile-'));
  mkdirSync(join(root, 'scripts/lib'), { recursive: true });
  mkdirSync(join(root, 'docs/runbooks'), { recursive: true });
  mkdirSync(join(root, 'apps/mobile'), { recursive: true });
  for (const script of ['check-mobile.mjs', 'scan-secrets.mjs', 'lib/is-main.mjs'])
    cpSync(`scripts/${script}`, join(root, 'scripts', script));
  cpSync('docs/runbooks/mobile-build.md', join(root, 'docs/runbooks/mobile-build.md'));
  for (const file of ['app.json', 'app.config.ts', 'eas.json', 'package.json'])
    cpSync(`apps/mobile/${file}`, join(root, 'apps/mobile', file));
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

const run = () =>
  spawnSync(process.execPath, [join(root, 'scripts/check-mobile.mjs')], { cwd: root, encoding: 'utf8' });
type Json = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const editJson = (file: string, change: (json: Json) => void) => {
  const path = join(root, 'apps/mobile', file);
  const json = JSON.parse(readFileSync(path, 'utf8')) as Json;
  change(json);
  writeFileSync(path, `${JSON.stringify(json, null, 2)}\n`);
};

describe('Task 706 check-mobile.mjs on a copy of apps/mobile', () => {
  test('P: the unchanged copy of the real files passes', () => {
    const result = run();
    expect(result.stderr).toBe('');
    expect(result.status).toBe(0);
    expect(result.stdout).toContain('are clean');
  });

  test('N: a secret key in eas.json fails', () => {
    editJson(
      'eas.json',
      (eas) => (eas.build.preview.env.EXPO_PUBLIC_BACKEND_PUBLISHABLE_KEY = `sb_secret_${'a1'.repeat(12)}`),
    );
    const result = run();
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('apps/mobile/eas.json');
    expect(result.stderr).toMatch(/secret pattern/);
  });

  test('N: an EAS variable that is not a public setting fails', () => {
    editJson('eas.json', (eas) => (eas.build.production.env = { SERVICE_ROLE_KEY: 'x' }));
    const result = run();
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('build.production.env.SERVICE_ROLE_KEY is not a public EXPO_PUBLIC_* setting');
  });

  test('N: a caret pin fails', () => {
    editJson('package.json', (pkg) => (pkg.dependencies['expo-network'] = '^58.0.3'));
    const result = run();
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('expo-network@^58.0.3 is not an exact pin');
  });

  test('N: a network, telemetry or update package fails', () => {
    editJson('package.json', (pkg) => (pkg.dependencies['expo-updates'] = '1.0.0'));
    const result = run();
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('expo-updates (dependencies) is not allowed');
  });

  test('N: a script that runs Expo without EXPO_NO_TELEMETRY=1 fails', () => {
    editJson('package.json', (pkg) => (pkg.scripts.start = 'expo start'));
    const result = run();
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('script start runs Expo or EAS without EXPO_NO_TELEMETRY=1');
  });

  test('N: a placeholder the runbook does not list fails', () => {
    editJson('app.json', (app) => (app.expo.extra = { note: '[NOT_IN_RUNBOOK]' }));
    const result = run();
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('placeholder [NOT_IN_RUNBOOK] is not listed in the runbook');
  });

  test('N: an update origin in app.json fails', () => {
    editJson('app.json', (app) => (app.expo.updates = { url: 'https://updates.example.test' }));
    const result = run();
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('expo.updates.url names an update origin');
  });

  test('N: signing material under apps/mobile fails', () => {
    writeFileSync(join(root, 'apps/mobile/release.keystore'), 'not a real keystore');
    const result = run();
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('release.keystore: signing material in the repository');
  });

  test('N: a missing EAS profile fails', () => {
    editJson('eas.json', (eas) => delete eas.build.production);
    const result = run();
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('build profile production is missing');
  });
});
