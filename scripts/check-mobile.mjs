#!/usr/bin/env node
// Static check of the mobile app's configuration (Task 706, ADR-032 phase 5; QG-08, QG-12, ADR-016; follows reserv's
// maestro-check in spirit: no simulator or account is needed). It reads apps/mobile only, plus the runbook's placeholder
// table, and checks:
//  - app.json, app.config.ts and eas.json carry no secret pattern, no secret-named key and no signing-material path;
//  - EAS profile variables are EXPO_NO_TELEMETRY or public EXPO_PUBLIC_* settings, and every profile (through `extends`)
//    sets EXPO_NO_TELEMETRY=1; the profiles development, preview and production exist;
//  - every [PLACEHOLDER] in those files is listed in docs/runbooks/mobile-build.md;
//  - apps/mobile/package.json pins exact versions, names no network, telemetry or update package, and every Expo or EAS
//    script sets EXPO_NO_TELEMETRY=1;
//  - no signing file (keystore, p8, p12, mobileprovision, pem, credentials.json) sits under apps/mobile.
// `--web-dist <dir>` instead checks a built web bundle: the build tools lightningcss and caniuse-lite (licence
// exceptions of scripts/check-licences.mjs) must not appear in it.
// A negative self-test runs first on synthetic fixtures, so a broken checker cannot pass silently. Exit 0 = pass.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

import { PATTERNS } from './scan-secrets.mjs';
import { isMain } from './lib/is-main.mjs';

const SIGNING_FILE = /\.(?:jks|keystore|p8|p12|pfx|mobileprovision|pem|key|cer)$|(?:^|\/)credentials\.json$/i;
const SECRET_KEY = /secret|password|passwd|private[-_]?key|api[-_]?key(?!id)|access[-_]?token|auth[-_]?token|signing/i;
// EAS settings that point at accounts or signing material.
const SIGNING_SETTING =
  /^(?:keystore\w*|serviceAccountKeyPath|ascApiKeyPath|ascApiKeyId|ascApiKeyIssuerId|appleId|appleTeamId|credentialsSource)$/;
const PUBLIC_ENV = /^EXPO_PUBLIC_[A-Z0-9_]+$/;
const SECRET_ENV_NAME = /SECRET|SERVICE|PRIVATE|PASSWORD|TOKEN|SIGNING|CREDENTIAL/;
const PLACEHOLDER = /\[[A-Z][A-Z0-9_]*\]/g;
const EXACT = /^\d+\.\d+\.\d+(?:-[\w.]+)?$/;
// Network, telemetry and update packages the app must not name. The backend is reached only through @reps/backend
// (ADR-016, EN-5): its SDK is not a dependency of the app. expo-updates and expo-insights are new origins or telemetry.
const DENIED_PACKAGES = [
  /^@supabase\//,
  /^axios$/,
  /^node-fetch$/,
  /^cross-fetch$/,
  /^isomorphic-fetch$/,
  /^ky$/,
  /^got$/,
  /^superagent$/,
  /^socket\.io-client$/,
  /^ws$/,
  /^react-native-sse$/,
  /^@apollo\//,
  /^expo-updates$/,
  /^expo-insights$/,
  /^expo-application-analytics$/,
  /^@sentry(-internal)?\//,
  /^sentry-expo$/,
  /^@?posthog/,
  /^mixpanel/,
  /^@amplitude\//,
  /^@segment\//,
  /^@datadog\//,
  /^@?bugsnag/,
  /^@react-native-firebase\//,
  /^firebase$/,
  /^@?newrelic/,
  /^react-native-(?:google-)?analytics/,
  /^appcenter/,
];
const WEB_DIST_DENIED = ['lightningcss', 'caniuse-lite'];

/** Every string value in a parsed JSON tree, with the path of its key. */
function* strings(value, path = '') {
  if (typeof value === 'string') yield { path, value };
  else if (Array.isArray(value)) for (const [i, v] of value.entries()) yield* strings(v, `${path}[${i}]`);
  else if (value && typeof value === 'object')
    for (const [k, v] of Object.entries(value)) yield* strings(v, path ? `${path}.${k}` : k);
}

function* keys(value, path = '') {
  if (Array.isArray(value)) for (const [i, v] of value.entries()) yield* keys(v, `${path}[${i}]`);
  else if (value && typeof value === 'object')
    for (const [k, v] of Object.entries(value)) {
      yield { path: path ? `${path}.${k}` : k, key: k, value: v };
      yield* keys(v, path ? `${path}.${k}` : k);
    }
}

/** Secret patterns, signing paths and secret-named keys in one config file (parsed JSON, or text for app.config.ts). */
export function checkConfigText(file, text, json) {
  const errors = [];
  text.split('\n').forEach((line, i) => {
    for (const { name, re } of PATTERNS) if (re.test(line)) errors.push(`${file}:${i + 1}: secret pattern "${name}"`);
  });
  if (json) {
    for (const { path, value } of strings(json))
      if (SIGNING_FILE.test(value)) errors.push(`${file}: ${path} names signing material (${value})`);
    for (const { path, key, value } of keys(json)) {
      if (SIGNING_SETTING.test(key)) errors.push(`${file}: ${path} is a signing or account setting`);
      else if (SECRET_KEY.test(key) && typeof value === 'string' && !/^\[[A-Z][A-Z0-9_]*\]$/.test(value))
        errors.push(`${file}: ${path} looks like a secret`);
    }
  }
  return errors;
}

/** The EAS profiles: public variables only, EXPO_NO_TELEMETRY on every profile, the three profiles of the runbook. */
export function checkEas(eas) {
  const errors = [];
  const profiles = eas?.build ?? {};
  for (const name of ['development', 'preview', 'production'])
    if (!profiles[name]) errors.push(`eas.json: build profile ${name} is missing`);
  const resolved = (name, seen = new Set()) => {
    if (seen.has(name) || !profiles[name]) return {};
    seen.add(name);
    const parent = profiles[name].extends ? resolved(profiles[name].extends, seen) : {};
    return { ...parent, ...(profiles[name].env ?? {}) };
  };
  for (const [name, profile] of Object.entries(profiles)) {
    for (const [variable, value] of Object.entries(profile.env ?? {})) {
      if (variable === 'EXPO_NO_TELEMETRY') continue;
      if (!PUBLIC_ENV.test(variable) || SECRET_ENV_NAME.test(variable))
        errors.push(`eas.json: build.${name}.env.${variable} is not a public EXPO_PUBLIC_* setting`);
      else if (typeof value !== 'string') errors.push(`eas.json: build.${name}.env.${variable} is not a string`);
    }
    if (resolved(name).EXPO_NO_TELEMETRY !== '1')
      errors.push(`eas.json: build.${name} does not set EXPO_NO_TELEMETRY=1`);
  }
  return errors;
}

/** Exact pins, no denied package, telemetry off on every Expo or EAS script. */
export function checkPackage(pkg) {
  const errors = [];
  for (const section of ['dependencies', 'devDependencies', 'optionalDependencies', 'peerDependencies']) {
    for (const [name, range] of Object.entries(pkg[section] ?? {})) {
      if (DENIED_PACKAGES.some((re) => re.test(name))) errors.push(`package.json: ${name} (${section}) is not allowed`);
      const ok = range === 'workspace:*' ? name.startsWith('@reps/') : EXACT.test(range);
      if (!ok) errors.push(`package.json: ${name}@${range} is not an exact pin`);
    }
  }
  for (const [name, command] of Object.entries(pkg.scripts ?? {})) {
    if (/\b(?:expo|eas-cli|eas(?= (?:build|submit)\b))\b/.test(command) && !/\bEXPO_NO_TELEMETRY=1\b/.test(command))
      errors.push(`package.json: script ${name} runs Expo or EAS without EXPO_NO_TELEMETRY=1`);
  }
  return errors;
}

/** app.json must not enable EAS Update (a new origin) or a telemetry plugin. */
export function checkApp(app) {
  const errors = [];
  const expo = app?.expo ?? {};
  if (expo.updates?.url) errors.push('app.json: expo.updates.url names an update origin (EN-5, QG-08)');
  for (const plugin of expo.plugins ?? []) {
    const name = Array.isArray(plugin) ? plugin[0] : plugin;
    if (DENIED_PACKAGES.some((re) => re.test(String(name)))) errors.push(`app.json: plugin ${name} is not allowed`);
  }
  return errors;
}

/** Every [PLACEHOLDER] in the config files must be listed in the runbook. */
export function checkPlaceholders(files, runbook) {
  const errors = [];
  const listed = new Set(runbook.match(PLACEHOLDER) ?? []);
  for (const [file, text] of Object.entries(files))
    for (const placeholder of new Set(text.match(PLACEHOLDER) ?? []))
      if (!listed.has(placeholder)) errors.push(`${file}: placeholder ${placeholder} is not listed in the runbook`);
  return errors;
}

/** Names of the build tools found in the files of a built web bundle. */
export function checkWebDist(files) {
  const errors = [];
  for (const [file, text] of Object.entries(files))
    for (const name of WEB_DIST_DENIED) {
      // `--lightningcss-light` and `--lightningcss-dark` are custom properties the minifier writes for light-dark();
      // they are its output, not the tool, so a name right after `--` is not a finding.
      const found = new RegExp(`(?<!--)${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`).test(text);
      if (found) errors.push(`${file}: contains build tool ${name}`);
    }
  return errors;
}

const walk = (dir, skip = new Set()) =>
  readdirSync(dir).flatMap((name) => {
    if (skip.has(name)) return [];
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path, skip) : [path];
  });

export function selfTest() {
  const failures = [];
  const expectFail = (label, errors) => errors.length === 0 && failures.push(`self-test: ${label} was not rejected`);
  const expectPass = (label, errors) => errors.length > 0 && failures.push(`self-test: ${label}: ${errors.join('; ')}`);
  const profile = (env) => ({
    build: {
      base: { env: { EXPO_NO_TELEMETRY: '1' } },
      development: { extends: 'base', ...env },
      preview: { extends: 'base' },
      production: { extends: 'base' },
    },
  });
  expectPass('clean eas.json', checkEas(profile({ env: { EXPO_PUBLIC_BACKEND_URL: 'https://x.example' } })));
  expectFail('secret-named EAS variable', checkEas(profile({ env: { EXPO_PUBLIC_SERVICE_KEY: 'x' } })));
  expectFail('non-public EAS variable', checkEas(profile({ env: { SUPABASE_URL: 'x' } })));
  expectFail('missing telemetry switch', checkEas({ build: { development: {}, preview: {}, production: {} } }));
  expectFail(
    'missing profile',
    checkEas({ build: { base: { env: { EXPO_NO_TELEMETRY: '1' } }, development: { extends: 'base' } } }),
  );
  expectFail('private key in a config', checkConfigText('x', '-----BEGIN PRIVATE KEY-----', {}));
  expectFail('secret key in a config', checkConfigText('x', 'sb_secret_abcdefghijklmnop', {}));
  expectFail('keystore path', checkConfigText('x', '', { android: { keystore: 'release.jks' } }));
  expectFail('signing file path', checkConfigText('x', '', { path: './certs/dist.p12' }));
  expectFail('secret-named key', checkConfigText('x', '', { extra: { apiKey: 'abc' } }));
  expectFail('service account setting', checkConfigText('x', '', { submit: { serviceAccountKeyPath: 'a' } }));
  expectPass('placeholder in a secret-named key', checkConfigText('x', '', { extra: { apiKey: '[API_KEY]' } }));
  expectPass(
    'publishable key',
    checkConfigText('x', 'sb_publishable_abcdefghijk', { a: 'sb_publishable_abcdefghijk' }),
  );
  expectFail('caret pin', checkPackage({ dependencies: { a: '^1.0.0' } }));
  expectFail('tilde pin', checkPackage({ devDependencies: { a: '~1.0.0' } }));
  expectFail('workspace dependency outside @reps', checkPackage({ dependencies: { a: 'workspace:*' } }));
  expectFail('the backend SDK', checkPackage({ dependencies: { '@supabase/supabase-js': '2.0.0' } }));
  expectFail('expo-updates', checkPackage({ dependencies: { 'expo-updates': '1.0.0' } }));
  expectFail('sentry', checkPackage({ dependencies: { '@sentry/react-native': '1.0.0' } }));
  expectFail('axios', checkPackage({ dependencies: { axios: '1.0.0' } }));
  expectFail('expo script without the telemetry switch', checkPackage({ scripts: { start: 'expo start' } }));
  expectPass(
    'clean package',
    checkPackage({
      dependencies: { expo: '58.0.16', '@reps/shared': 'workspace:*' },
      scripts: { start: 'EXPO_NO_TELEMETRY=1 expo start' },
    }),
  );
  expectFail('update origin', checkApp({ expo: { updates: { url: 'https://u.example' } } }));
  expectFail('telemetry plugin', checkApp({ expo: { plugins: ['sentry-expo'] } }));
  expectPass('router plugin', checkApp({ expo: { plugins: ['expo-router', ['expo-splash-screen', {}]] } }));
  expectFail('unlisted placeholder', checkPlaceholders({ f: '"id": "[NEW_ID]"' }, '| `[OTHER]` |'));
  expectPass('listed placeholder', checkPlaceholders({ f: '"id": "[NEW_ID]"' }, '| `[NEW_ID]` |'));
  expectFail('build tool in the web bundle', checkWebDist({ 'a.js': 'x lightningcss y' }));
  expectFail('browser data in the web bundle', checkWebDist({ 'a.js': 'caniuse-lite' }));
  expectPass('clean web bundle', checkWebDist({ 'a.js': 'react' }));
  expectPass(
    'minifier custom properties are output, not the tool',
    checkWebDist({ 'a.css': ':root{--lightningcss-light: ;--lightningcss-dark:initial}' }),
  );
  expectFail(
    'tool path next to a custom property',
    checkWebDist({ 'a.js': '--lightningcss-light:1 node_modules/lightningcss/index.js' }),
  );
  if (!SIGNING_FILE.test('a/credentials.json') || SIGNING_FILE.test('a/app.json'))
    failures.push('self-test: signing file pattern');
  return failures;
}

function run() {
  const failures = selfTest();
  if (failures.length) {
    console.error(failures.join('\n'));
    process.exit(1);
  }
  const distAt = process.argv.indexOf('--web-dist');
  if (distAt !== -1) {
    const dir = process.argv[distAt + 1];
    if (!dir || !existsSync(dir)) {
      console.error(`check-mobile: web bundle directory not found: ${dir ?? '(none)'}`);
      process.exit(1);
    }
    const files = walk(dir).filter((f) => /\.(?:[cm]?js|css|html|json|map|webmanifest)$/.test(f));
    if (files.length === 0) {
      // A directory with no bundle files (a wrong path such as apps/web/dist/assets) checked nothing: never a pass.
      console.error(`check-mobile: no web bundle files (.js, .css, .html) under ${dir}`);
      process.exit(1);
    }
    const errors = checkWebDist(Object.fromEntries(files.map((f) => [f, readFileSync(f, 'utf8')])));
    if (errors.length) {
      console.error(errors.join('\n'));
      process.exit(1);
    }
    console.log(
      `check-mobile: self-test pass; ${files.length} web bundle files, no build tool (${WEB_DIST_DENIED.join(', ')})`,
    );
    return;
  }
  const root = 'apps/mobile';
  const read = (name) => readFileSync(join(root, name), 'utf8');
  const app = read('app.json');
  const eas = read('eas.json');
  const config = read('app.config.ts');
  const runbook = readFileSync('docs/runbooks/mobile-build.md', 'utf8');
  const errors = [
    ...checkConfigText('apps/mobile/app.json', app, JSON.parse(app)),
    ...checkConfigText('apps/mobile/eas.json', eas, JSON.parse(eas)),
    ...checkConfigText('apps/mobile/app.config.ts', config, null),
    ...checkEas(JSON.parse(eas)),
    ...checkApp(JSON.parse(app)),
    ...checkPackage(JSON.parse(read('package.json'))),
    ...checkPlaceholders({ 'app.json': app, 'app.config.ts': config, 'eas.json': eas }, runbook),
    ...walk(root, new Set(['node_modules', 'dist', '.expo']))
      .filter((f) => SIGNING_FILE.test(f))
      .map((f) => `${f}: signing material in the repository`),
  ];
  if (errors.length) {
    console.error(errors.join('\n'));
    console.error(`FAIL check-mobile: ${errors.length} problem(s)`);
    process.exit(1);
  }
  console.log(
    'check-mobile: self-test pass; app.json, app.config.ts, eas.json and package.json of apps/mobile are clean',
  );
}

if (isMain(import.meta.url)) run();
