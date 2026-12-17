#!/usr/bin/env node
// Static check of the mobile app's Maestro flows (Task 716, ADR-032; follows reserv's scripts/maestro-check.mjs in
// spirit: no simulator, device or account is needed). It reads apps/mobile/.maestro/*.yaml and checks that each flow
//  - starts with `appId: ${APP_ID}` (the id comes from the run, never from the repository, QG-12) and a `---` line;
//  - uses only the allowed commands (no runScript, evalScript or network, QG-08);
//  - names, in assertVisible, assertNotVisible and tapOn, only text that is the Romanian value of a typed key (`ro`,
//    ADR-014), so a renamed or removed text fails here and not on a device;
//  - types only `${...}` values with inputText (no e-mail, code or password in the repository), and carries no secret;
//  - opens, with openLink, only a link of the app's scheme (app.json) that names an existing route file under app/.
// A small YAML subset is read (the flows are lists of `- command: value` with optional indented options); anything else
// fails. A negative self-test runs first on synthetic fixtures, so a broken checker cannot pass silently. Exit 0 = pass.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

import { ro } from '../packages/i18n/src/ro.ts';
import { PATTERNS } from './scan-secrets.mjs';

const ROOT = 'apps/mobile';
const COMMANDS = new Set([
  'launchApp',
  'stopApp',
  'clearState',
  'assertVisible',
  'assertNotVisible',
  'tapOn',
  'inputText',
  'hideKeyboard',
  'back',
  'scroll',
  'waitForAnimationToEnd',
  'openLink',
]);
const TEXT_COMMANDS = new Set(['assertVisible', 'assertNotVisible', 'tapOn']);

/** `'text'`, `"text"` or bare text to its value. */
const unquote = (raw) => {
  const value = raw.trim();
  const quoted = /^(['"])(.*)\1$/.exec(value);
  return quoted ? quoted[2] : value;
};

/** The steps of one flow: `{ command, value, line }`, plus the header lines and the problems found while reading. */
export function readFlow(file, text) {
  const errors = [];
  const lines = text.split('\n');
  const separator = lines.findIndex((line) => line.trim() === '---');
  if (separator === -1) errors.push(`${file}: no --- line between the header and the steps`);
  const header = lines.slice(0, Math.max(separator, 0));
  const appIds = header.filter((line) => /^appId:/.test(line));
  if (appIds.length !== 1 || unquote(appIds[0].slice('appId:'.length)) !== '${APP_ID}')
    errors.push(`${file}: the header must hold exactly one line "appId: \${APP_ID}" (no id in the repository)`);
  const steps = [];
  if (separator === -1) return { steps, errors };
  lines.forEach((line, index) => {
    if (index <= separator || line.trim() === '' || line.trim().startsWith('#')) return;
    const at = `${file}:${index + 1}`;
    if (/^\s+/.test(line)) return; // an option of the step above (for example clearState: true)
    const step = /^- ([A-Za-z]+)(?::(.*))?$/.exec(line);
    if (!step) {
      errors.push(`${at}: not a step ("- command" or "- command: value"): ${line.trim()}`);
      return;
    }
    steps.push({ command: step[1], value: step[2] === undefined ? '' : unquote(step[2]), line: index + 1 });
  });
  if (steps.length === 0) errors.push(`${file}: no steps`);
  return { steps, errors };
}

/** Problems in one flow against the text table, the app scheme and the route files. */
export function checkFlow(file, text, { texts, scheme, routes }) {
  const { steps, errors } = readFlow(file, text);
  text.split('\n').forEach((line, index) => {
    for (const { name, re } of PATTERNS)
      if (re.test(line)) errors.push(`${file}:${index + 1}: secret pattern "${name}"`);
  });
  for (const { command, value, line } of steps) {
    const at = `${file}:${line}`;
    if (!COMMANDS.has(command)) errors.push(`${at}: command ${command} is not allowed`);
    else if (TEXT_COMMANDS.has(command)) {
      if (value === '') errors.push(`${at}: ${command} needs a text`);
      else if (!texts.has(value)) errors.push(`${at}: "${value}" is not the Romanian value of a typed text key`);
    } else if (command === 'inputText' && !/^\$\{[A-Z0-9_]+\}$/.test(value))
      errors.push(`${at}: inputText may type only an \${ENV} value, never a literal`);
    else if (command === 'openLink') {
      const link = /^([a-z][a-z0-9+.-]*):\/\/([^?#]*)/.exec(value);
      if (!link || link[1] !== scheme) errors.push(`${at}: openLink must use the ${scheme}:// scheme`);
      else if (!routes.has(link[2].replace(/\/$/, ''))) errors.push(`${at}: no route file for ${link[2]}`);
    }
  }
  return errors;
}

/** The route paths of the Expo Router `app/` folder: `sign-in`, `food/entry`, with `(group)` folders left out. */
export function routePaths(files) {
  const routes = new Set(['']);
  for (const file of files) {
    const path = file
      .replace(/\.[jt]sx?$/, '')
      .split('/')
      .filter((part) => !/^\(.*\)$/.test(part))
      .join('/')
      .replace(/(^|\/)index$/, '');
    if (!path.startsWith('_layout') && !path.endsWith('_layout')) routes.add(path);
  }
  return routes;
}

function walk(dir, base = dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? walk(join(dir, entry.name), base) : [join(dir, entry.name).slice(base.length + 1)],
  );
}

function selfTest() {
  const failures = [];
  const context = { texts: new Set(['Intră în cont']), scheme: 'ritm', routes: new Set(['', 'sign-in']) };
  const flow = (steps, header = 'appId: ${APP_ID}') => `${header}\n---\n${steps}\n`;
  const expect = (name, text, fragment) => {
    const errors = checkFlow('f.yaml', text, context);
    if (fragment === null ? errors.length > 0 : !errors.some((error) => error.includes(fragment)))
      failures.push(`self-test: ${name} (got ${JSON.stringify(errors)})`);
  };
  expect(
    'a good flow passes',
    flow("- launchApp:\n    clearState: true\n- tapOn: 'Intră în cont'\n- openLink: ritm://sign-in"),
    null,
  );
  expect('an unknown text fails', flow("- tapOn: 'Intră'"), 'not the Romanian value');
  expect('a literal id fails', flow('- launchApp', 'appId: com.example.app'), 'appId');
  expect('a missing separator fails', 'appId: ${APP_ID}\n- launchApp\n', '---');
  expect('runScript fails', flow('- runScript: evil.js'), 'not allowed');
  expect('a literal input fails', flow("- inputText: 'a@b.ro'"), 'inputText');
  expect('an env input passes', flow('- inputText: ${EMAIL}'), null);
  expect('another scheme fails', flow('- openLink: https://example.com/sign-in'), 'scheme');
  expect('a missing route fails', flow('- openLink: ritm://nowhere'), 'no route file');
  expect('no steps fails', flow(''), 'no steps');
  expect('a secret fails', flow("- tapOn: 'Intră în cont'\n# AKIAABCDEFGHIJKLMNOP"), 'secret pattern');
  const routes = routePaths(['index.tsx', 'sign-in.tsx', '_layout.tsx', '(app)/food/index.tsx', '(app)/_layout.tsx']);
  if (!(
    routes.has('sign-in') &&
    routes.has('food') &&
    routes.has('') &&
    !routes.has('_layout') &&
    !routes.has('(app)/_layout')
  ))
    failures.push(`self-test: route paths ${[...routes].join(',')}`);
  return failures;
}

function run() {
  const failures = selfTest();
  if (failures.length) {
    console.error(failures.join('\n'));
    process.exit(1);
  }
  const dir = join(ROOT, '.maestro');
  const flows = existsSync(dir) ? readdirSync(dir).filter((name) => /\.ya?ml$/.test(name)) : [];
  const errors = [];
  if (flows.length === 0) errors.push(`${dir}: no flow files`);
  const scheme = JSON.parse(readFileSync(join(ROOT, 'app.json'), 'utf8')).expo?.scheme;
  const context = {
    texts: new Set(Object.values(ro)),
    scheme,
    routes: routePaths(walk(join(ROOT, 'app'))),
  };
  for (const name of flows) errors.push(...checkFlow(`${dir}/${name}`, readFileSync(join(dir, name), 'utf8'), context));
  if (errors.length) {
    console.error(errors.join('\n'));
    console.error(`FAIL maestro-check: ${errors.length} problem(s)`);
    process.exit(1);
  }
  console.log(
    `maestro-check: self-test pass; ${flows.length} flows, every text a typed key, every link an existing route`,
  );
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) run();
