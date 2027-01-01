#!/usr/bin/env node
// Dependency licence allowlist and telemetry denylist (WP-011; QG-08, T-179, T-180; TH-024, TH-025).
// Every installed package must carry a licence on the allowlist; a dev-only exception names the package and its reason
// and never applies to a runtime package. No package in the lockfile (any platform) may match the telemetry denylist,
// except the owner-approved eas-cli-only versions (EAS_CLI_EXCEPTIONS).
// A negative self-test runs first on synthetic fixtures, so a broken checker cannot pass silently.
// Options: --licences-json <file> (output of `pnpm licenses list --json`), --prod-json <file> (same with --prod),
// --lockfile <file> (default pnpm-lock.yaml). Exit 0 = pass.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

// Permissive licences accepted for any dependency, runtime or dev.
export const ALLOWED = new Set([
  'MIT',
  'ISC',
  'Apache-2.0',
  'BSD-2-Clause',
  'BSD-3-Clause',
  '0BSD',
  'BlueOak-1.0.0',
  // Owner decision 2026-12-16 (Task 705, "Allow permissive + build-tool exceptions"): permissive licences pulled in by
  // the Expo toolchain: MIT-0 (@csstools/color-helpers), Unlicense (big-integer, stream-buffers), Python-2.0 (argparse).
  'MIT-0',
  'Unlicense',
  'Python-2.0',
  // Owner decision 2026-12-25 ("Allow it"): public-domain dedication; mdn-data, which react-native-svg brings through
  // css-tree.
  'CC0-1.0',
  // Owner decision 2027-01-01 (ADR-062): the SIL Open Font License of the bundled Plus Jakarta Sans and Inter fonts.
  'OFL-1.1',
]);

// Dev and build-time exceptions: package name pattern → licence and reason. Never valid for a runtime dependency.
export const DEV_EXCEPTIONS = [
  {
    // Owner decision 2026-12-10, word for word: "Allow dev-only (Recommended)" (G-014, T-191).
    name: /^axe-core$/,
    licence: 'MPL-2.0',
    reason:
      'Accessibility rules engine for the T-191 tests (jsdom find-it and Playwright), unmodified; a devDependency, ' +
      'nothing of it ships in the bundle',
  },
];

// Build-tool exceptions (owner decision 2026-12-16, Task 705): lightningcss (CSS minifier of Vite and Metro) and
// caniuse-lite (browser support data), which pnpm counts as runtime once they sit under expo or react-native. They run
// only in the Vite/Expo/Metro/Babel toolchain, unmodified; nothing of them ships in a bundle (scripts/check-mobile.mjs
// --web-dist checks the web bundle). Valid for these names and licences only, never for another package.
export const BUILD_TOOL_EXCEPTIONS = [
  { name: /^lightningcss(-[a-z0-9-]+)?$/, licence: 'MPL-2.0' },
  { name: /^caniuse-lite$/, licence: 'CC-BY-4.0' },
];

// Owner decision 2026-12-26 (Question 864): eas-cli 28.5.0, the pinned build CLI of apps/mobile (Task 718), brings BUSL-1.1
// and unclear licences and Sentry and Segment packages. Exactly these name@version pairs pass the licence list and the
// telemetry denylist, and only while nothing but that devDependency reaches them (easCliOnly). A new version, a new
// package or a second path to one of them fails again.
export const EAS_CLI = { name: 'eas-cli', version: '28.5.0' };
export const EAS_CLI_EXCEPTIONS = new Set([
  '@expo/logger@28.5.0',
  '@expo/steps@28.5.0',
  '@expo/turtle-spawn@28.5.0',
  'golden-fleece@1.0.9',
  'qrcode-terminal@0.12.0',
  '@segment/ajv-human-errors@2.16.0',
  '@segment/loosely-validate-event@2.0.0',
  '@sentry-internal/tracing@7.77.0',
  '@sentry/core@7.77.0',
  '@sentry/node@7.77.0',
  '@sentry/types@7.77.0',
  '@sentry/utils@7.77.0',
]);

// Analytics, telemetry, session-replay and error-reporting packages (ADR-016, ADR-021: no third-party telemetry).
export const DENYLIST = [
  /^@sentry(-internal)?\//,
  /^@?posthog/,
  /^mixpanel/,
  /^@amplitude\//,
  /^amplitude-js$/,
  /^@segment\//,
  /^analytics-node$/,
  /^@datadog\//,
  /^dd-trace$/,
  /^@?newrelic/,
  /^@?bugsnag/,
  /^logrocket/,
  /^@vercel\/(analytics|speed-insights)$/,
  /^applicationinsights$/,
  /^@microsoft\/applicationinsights/,
  /^rollbar$/,
  /^@honeybadger-io\//,
  /^raygun/,
  /^@fullstory\//,
  /^@?hotjar/,
  /^react-ga4?$/,
  /^@heap/,
  /^@opentelemetry\//,
  /^@?launchdarkly/,
  /^@statsig\//,
  /^@growthbook\//,
  /^@elastic\/apm-rum/,
  /^elastic-apm-node$/,
  /^@grafana\/faro/,
  /^trackjs/,
  /^plausible-tracker$/,
  /^@aptabase\//,
  /^@highlight-run\//,
  /^highlight\.run$/,
  /^@logtail\//,
  /^@axiomhq\//,
  /^universal-analytics$/,
  /^@firebase\/(analytics|performance)/,
  /^firebase$/,
  /^checkpoint-client$/,
  /^@nuxt\/telemetry$/,
];

// SPDX expression: passes when every AND term passes and, inside it, at least one OR alternative passes.
export function licenceAccepted(expr, accept) {
  const clean = String(expr ?? '')
    .replace(/[()]/g, ' ')
    .trim();
  if (!clean || /^unknown$/i.test(clean) || /^see license/i.test(clean)) return false;
  return clean.split(/\s+AND\s+/).every((term) => term.split(/\s+OR\s+/).some((alt) => accept(alt.trim())));
}

const unquote = (text) => text.replace(/^'(.*)'$/, '$1');
const bareId = (key) => key.replace(/\(.*$/, '');

// The excepted name@version pairs that are reachable through the eas-cli devDependency and by no other path. Walks
// `importers` and `snapshots` of the lockfile. A dependency without a snapshot throws: the walk is never partial.
export function easCliOnly(lockText, exceptions = EAS_CLI_EXCEPTIONS) {
  const snapshots = new Map();
  const viaEas = [];
  const others = [];
  let top = '';
  let key = '';
  let block = '';
  let dep = '';
  for (const line of lockText.split('\n')) {
    let m;
    if (/^\S/.test(line)) top = line;
    else if ((m = line.match(/^ {2}(\S.*?):(?: \{\})?$/))) {
      key = unquote(m[1]);
      block = '';
      if (top === 'snapshots:') snapshots.set(key, []);
    } else if ((m = line.match(/^ {4}(\S+):/))) block = m[1];
    else if (!/^(dependencies|devDependencies|optionalDependencies):?$/.test(block)) continue;
    else if (top === 'snapshots:' && (m = line.match(/^ {6}(\S+): (.+)$/))) {
      snapshots.get(key).push([unquote(m[1]), unquote(m[2])]);
    } else if (top === 'importers:' && (m = line.match(/^ {6}(\S+):$/))) dep = unquote(m[1]);
    else if (top === 'importers:' && (m = line.match(/^ {8}version: (.+)$/))) {
      const version = unquote(m[1]);
      const eas = block === 'devDependencies' && dep === EAS_CLI.name && bareId(version) === EAS_CLI.version;
      (eas ? viaEas : others).push([dep, version]);
    }
  }
  const reach = (roots) => {
    const seen = new Set();
    const queue = [...roots];
    while (queue.length) {
      const [name, version] = queue.pop();
      if (version.startsWith('link:')) continue;
      // An npm alias resolves to a full snapshot key instead of a version.
      const next = snapshots.has(`${name}@${version}`) ? `${name}@${version}` : version;
      if (seen.has(next)) continue;
      const deps = snapshots.get(next);
      if (!deps) throw new Error(`lockfile has no snapshot for ${name}@${version}`);
      seen.add(next);
      queue.push(...deps);
    }
    return new Set([...seen].map(bareId));
  };
  const eas = reach(viaEas);
  const rest = reach(others);
  return new Set([...exceptions].filter((id) => eas.has(id) && !rest.has(id)));
}

// name → versions in the lockfile's `packages` and `snapshots`.
export function lockfileVersions(lockText) {
  const versions = new Map();
  let inPackages = false;
  for (const line of lockText.split('\n')) {
    if (/^\S/.test(line)) inPackages = line === 'packages:' || line === 'snapshots:';
    if (!inPackages) continue;
    const m = line.match(/^ {2}'?((?:@[^/@\s']+\/)?[^@\s']+)@([^('\s:]+(?::[^('\s:]+)*)/);
    if (!m) continue;
    if (!versions.has(m[1])) versions.set(m[1], new Set());
    versions.get(m[1]).add(m[2]);
  }
  return versions;
}

const allExempt = (name, versions, exempt) => {
  const list = [...(versions ?? [])];
  return list.length > 0 && list.every((v) => exempt.has(`${name}@${v}`));
};

// licences: { licence: [{ name, versions }] } as printed by `pnpm licenses list --json`.
export function checkLicences(all, prod, exempt = new Set()) {
  const errors = [];
  const runtime = new Set(Object.values(prod).flatMap((list) => list.map((p) => p.name)));
  for (const [licence, list] of Object.entries(all)) {
    for (const pkg of list) {
      const isRuntime = runtime.has(pkg.name);
      const ok = licenceAccepted(licence, (alt) => {
        if (ALLOWED.has(alt)) return true;
        if (BUILD_TOOL_EXCEPTIONS.some((e) => e.licence === alt && e.name.test(pkg.name))) return true;
        return !isRuntime && DEV_EXCEPTIONS.some((e) => e.licence === alt && e.name.test(pkg.name));
      });
      if (!ok && !(!isRuntime && allExempt(pkg.name, pkg.versions, exempt))) {
        const where = isRuntime ? 'runtime' : 'dev';
        errors.push(`licence not allowed: ${pkg.name}@${(pkg.versions ?? []).join(',')} (${licence}, ${where})`);
      }
    }
  }
  return errors;
}

export function lockfilePackageNames(lockText) {
  return new Set(lockfileVersions(lockText).keys());
}

export function checkDenylist(names, versions = new Map(), exempt = new Set()) {
  return [...names]
    .filter((n) => DENYLIST.some((re) => re.test(n)) && !allExempt(n, versions.get(n), exempt))
    .map((n) => `telemetry package denied: ${n}`);
}

function selfTest() {
  const failures = [];
  const expectFail = (label, errors) => errors.length === 0 && failures.push(`self-test: ${label} was not rejected`);
  const expectPass = (label, errors) => errors.length > 0 && failures.push(`self-test: ${label}: ${errors.join('; ')}`);
  const pkg = (name) => [{ name, versions: ['1.0.0'] }];
  expectFail('GPL-3.0 dependency', checkLicences({ 'GPL-3.0': pkg('x') }, {}));
  expectFail('unknown licence', checkLicences({ Unknown: pkg('x') }, {}));
  expectPass(
    'build-tool exception at runtime',
    checkLicences({ 'MPL-2.0': pkg('lightningcss') }, { 'MPL-2.0': pkg('lightningcss') }),
  );
  expectFail('build-tool exception for another package', checkLicences({ 'MPL-2.0': pkg('other-mpl') }, {}));
  expectFail('GPL-3.0 as a build tool', checkLicences({ 'GPL-3.0': pkg('lightningcss') }, {}));
  expectFail('AND with a denied term', checkLicences({ 'MIT AND GPL-2.0': pkg('x') }, {}));
  expectPass('MIT dependency', checkLicences({ MIT: pkg('x') }, {}));
  expectPass('OR with one allowed term', checkLicences({ '(MIT OR GPL-3.0)': pkg('x') }, {}));
  expectPass('build tool binary at dev time', checkLicences({ 'MPL-2.0': pkg('lightningcss-linux-x64-gnu') }, {}));
  expectPass(
    'caniuse-lite at runtime',
    checkLicences({ 'CC-BY-4.0': pkg('caniuse-lite') }, { 'CC-BY-4.0': pkg('caniuse-lite') }),
  );
  expectFail('CC-BY-4.0 for another package', checkLicences({ 'CC-BY-4.0': pkg('other-data') }, {}));
  expectPass(
    'MIT-0 (@csstools/color-helpers)',
    checkLicences({ 'MIT-0': pkg('@csstools/color-helpers') }, { 'MIT-0': pkg('@csstools/color-helpers') }),
  );
  expectPass(
    'Unlicense (big-integer)',
    checkLicences({ Unlicense: pkg('big-integer') }, { Unlicense: pkg('big-integer') }),
  );
  expectPass(
    'Python-2.0 (argparse)',
    checkLicences({ 'Python-2.0': pkg('argparse') }, { 'Python-2.0': pkg('argparse') }),
  );
  expectFail('Python-2.0 AND GPL-3.0', checkLicences({ 'Python-2.0 AND GPL-3.0': pkg('argparse') }, {}));
  expectPass('axe-core as a dev-only test tool', checkLicences({ 'MPL-2.0': pkg('axe-core') }, {}));
  expectFail('axe-core at runtime', checkLicences({ 'MPL-2.0': pkg('axe-core') }, { 'MPL-2.0': pkg('axe-core') }));
  expectFail('another MPL-2.0 package', checkLicences({ 'MPL-2.0': pkg('axe-core-extra') }, {}));
  const lock =
    "packages:\n\n  '@sentry/browser@9.0.0':\n    resolution: {}\n  posthog-js@1.0.0:\n    resolution: {}\n  react@19.3.1:\n";
  const names = lockfilePackageNames(lock);
  if (!names.has('@sentry/browser') || !names.has('react')) failures.push('self-test: lockfile parser missed a name');
  if (checkDenylist(names).length !== 2)
    failures.push('self-test: denylist did not reject @sentry/browser and posthog-js');
  expectPass('react is not telemetry', checkDenylist(new Set(['react', 'react-dom', 'vite'])));
  const graph = (extra, block = 'devDependencies', version = EAS_CLI.version) =>
    [
      'importers:',
      '',
      '  apps/mobile:',
      `    ${block}:`,
      '      eas-cli:',
      `        specifier: ${version}`,
      `        version: ${version}`,
      ...extra,
      '',
      'snapshots:',
      '',
      `  eas-cli@${version}:`,
      '    dependencies:',
      "      '@sentry/core': 7.77.0",
      '',
      "  '@sentry/core@7.77.0': {}",
    ].join('\n');
  const exemptOf = (...a) => easCliOnly(graph(...a));
  const sentry = (exempt, version = '7.77.0') =>
    checkDenylist(new Set(['@sentry/core']), new Map([['@sentry/core', new Set([version])]]), exempt);
  const busl = [{ name: '@sentry/core', versions: ['7.77.0'] }];
  const ok = exemptOf([]);
  expectPass('eas-cli exception on the denylist', sentry(ok));
  expectPass('eas-cli exception on licences', checkLicences({ 'BUSL-1.1': busl }, {}, ok));
  expectFail('eas-cli exception at runtime', checkLicences({ 'BUSL-1.1': busl }, { 'BUSL-1.1': busl }, ok));
  expectFail('another version of an excepted package', sentry(ok, '7.78.0'));
  expectFail('another package under eas-cli', checkLicences({ 'BUSL-1.1': pkg('other') }, {}, ok));
  expectFail('another eas-cli version', sentry(exemptOf([], 'devDependencies', '28.6.0')));
  expectFail('eas-cli as a runtime dependency', sentry(exemptOf([], 'dependencies')));
  const second = ["      '@sentry/core':", '        specifier: 7.77.0', '        version: 7.77.0'];
  expectFail('an excepted package also used elsewhere', sentry(exemptOf(second)));
  return failures;
}

function arg(name) {
  const i = process.argv.indexOf(name);
  return i === -1 ? undefined : process.argv[i + 1];
}

function pnpmLicences(prod) {
  const out = execFileSync('pnpm', ['licenses', 'list', '--json', ...(prod ? ['--prod'] : [])], {
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  });
  return JSON.parse(out.trim() || '{}');
}

const failures = selfTest();
if (failures.length) {
  console.error(failures.join('\n'));
  process.exit(1);
}

const allJson = arg('--licences-json');
const prodJson = arg('--prod-json');
const all = allJson ? JSON.parse(readFileSync(allJson, 'utf8')) : pnpmLicences(false);
const prod = prodJson ? JSON.parse(readFileSync(prodJson, 'utf8')) : allJson ? {} : pnpmLicences(true);
const lockText = readFileSync(arg('--lockfile') ?? 'pnpm-lock.yaml', 'utf8');
const names = lockfilePackageNames(lockText);
const exempt = easCliOnly(lockText);

const errors = [...checkLicences(all, prod, exempt), ...checkDenylist(names, lockfileVersions(lockText), exempt)];
if (names.size === 0) errors.push('lockfile lists no packages: parser or path is wrong');
if (errors.length) {
  console.error(errors.join('\n'));
  console.error(`FAIL licences: ${errors.length} problem(s)`);
  process.exit(1);
}
const count = Object.values(all).reduce((n, list) => n + list.length, 0);
const runtimeCount = Object.values(prod).reduce((n, list) => n + list.length, 0);
console.log(
  `licences: self-test pass; ${count} installed packages (${runtimeCount} runtime) on the allowlist; ` +
    `${names.size} lockfile names, none denied; ${exempt.size} eas-cli-only exception(s)`,
);
