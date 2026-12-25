// Task 715 (D-729 catch-up for Task 716): scripts/maestro-check.mjs passes on the real flows, and on a temporary copy
// with one fault each exits 1 naming it. Beyond the checker's own self-test on synthetic fixtures.
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { checkFlow, readFlow, routePaths } from '../../scripts/maestro-check.mjs';

let root = '';
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'reps-maestro-'));
  mkdirSync(join(root, 'scripts/lib'), { recursive: true });
  mkdirSync(join(root, 'packages/i18n'), { recursive: true });
  mkdirSync(join(root, 'apps/mobile'), { recursive: true });
  for (const script of ['maestro-check.mjs', 'scan-secrets.mjs', 'lib/is-main.mjs'])
    cpSync(`scripts/${script}`, join(root, 'scripts', script));
  cpSync('packages/i18n/src', join(root, 'packages/i18n/src'), { recursive: true });
  cpSync('packages/shared', join(root, 'packages/shared'), { recursive: true });
  cpSync('apps/mobile/app', join(root, 'apps/mobile/app'), { recursive: true });
  cpSync('apps/mobile/.maestro', join(root, 'apps/mobile/.maestro'), { recursive: true });
  cpSync('apps/mobile/app.json', join(root, 'apps/mobile/app.json'));
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

const run = () =>
  spawnSync(process.execPath, [join(root, 'scripts/maestro-check.mjs')], { cwd: root, encoding: 'utf8' });
const flow = (name: string) => join(root, 'apps/mobile/.maestro', name);

describe('maestro-check on the repository', () => {
  test('P: the real flows pass', () => {
    const result = spawnSync(process.execPath, [resolve('scripts/maestro-check.mjs')], { encoding: 'utf8' });
    expect(result.status).toBe(0);
    expect(result.stdout).toContain('maestro-check: self-test pass');
  });
});

describe('maestro-check on a copy with one fault', () => {
  test('P: the copy passes unedited', () => {
    expect(run().status).toBe(0);
  });
  test('N: a text that is not a typed key fails and names file and line', () => {
    const file = flow('welcome.yaml');
    writeFileSync(file, `${readFileSync(file, 'utf8')}- assertVisible: 'Text care nu există'\n`);
    const result = run();
    expect(result.status).toBe(1);
    expect(result.stderr).toMatch(
      /welcome\.yaml:\d+: "Text care nu există" is not the Romanian value of a typed text key/,
    );
  });
  test('N: a literal application id fails', () => {
    const file = flow('welcome.yaml');
    writeFileSync(file, readFileSync(file, 'utf8').replace('${APP_ID}', 'ro.exemplu.app'));
    expect(run().stderr).toContain('appId');
  });
  test('N: a flow folder with no flow fails', () => {
    rmSync(flow('welcome.yaml'));
    rmSync(flow('sign-in.yaml'));
    const result = run();
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('no flow files');
  });
});

const context = { texts: new Set(['Intră în cont']), scheme: 'reps', routes: new Set(['', 'sign-in']) };
const ok = "appId: ${APP_ID}\n---\n- launchApp\n- tapOn: 'Intră în cont'\n";

describe('readFlow, checkFlow and routePaths', () => {
  test('P: a flow reads into its steps with their line numbers', () => {
    const { steps, errors } = readFlow('f.yaml', ok);
    expect(errors).toEqual([]);
    expect(steps).toEqual([
      { command: 'launchApp', value: '', line: 3 },
      { command: 'tapOn', value: 'Intră în cont', line: 4 },
    ]);
  });
  test('N: a line that is not a step is named', () => {
    expect(readFlow('f.yaml', 'appId: ${APP_ID}\n---\nlaunchApp\n').errors[0]).toContain('not a step');
  });
  test('P: a good flow has no problems', () => {
    expect(checkFlow('f.yaml', ok, context)).toEqual([]);
  });
  test('N: a command outside the allowed list, a literal input and a foreign link each fail', () => {
    const bad = (steps: string) => checkFlow('f.yaml', `appId: \${APP_ID}\n---\n${steps}\n`, context).join('\n');
    expect(bad('- runScript: x.js')).toContain('not allowed');
    expect(bad("- inputText: 'a@b.ro'")).toContain('inputText');
    expect(bad('- openLink: https://example.com/sign-in')).toContain('scheme');
    expect(bad('- openLink: reps://nowhere')).toContain('no route file');
  });
  test('P: route paths leave out group folders, layouts and index', () => {
    const routes = routePaths(['index.tsx', 'sign-in.tsx', '_layout.tsx', '(app)/food/index.tsx', '(app)/_layout.tsx']);
    expect([...routes].sort()).toEqual(['', 'food', 'sign-in']);
  });
});
