#!/usr/bin/env node
// Dependency licence allowlist and telemetry denylist (WP-011; QG-08, T-179, T-180; TH-024, TH-025).
// Every installed package must carry a licence on the allowlist; a dev-only exception names the package and its reason
// and never applies to a runtime package. No package in the lockfile (any platform) may match the telemetry denylist.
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
  // Owner decision 2026-12-25 (Task 912, "Allow CC0-1.0"): public-domain dedication, strictly more permissive than MIT,
  // pulled in by react-native-svg's css-tree/css-select (mdn-data).
  'CC0-1.0',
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

// licences: { licence: [{ name, versions }] } as printed by `pnpm licenses list --json`.
export function checkLicences(all, prod) {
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
      if (!ok) {
        const where = isRuntime ? 'runtime' : 'dev';
        errors.push(`licence not allowed: ${pkg.name}@${(pkg.versions ?? []).join(',')} (${licence}, ${where})`);
      }
    }
  }
  return errors;
}

export function lockfilePackageNames(lockText) {
  const names = new Set();
  let inPackages = false;
  for (const line of lockText.split('\n')) {
    if (/^\S/.test(line)) inPackages = line === 'packages:' || line === 'snapshots:';
    if (!inPackages) continue;
    const m = line.match(/^ {2}'?((?:@[^/@\s']+\/)?[^@\s']+)@/);
    if (m) names.add(m[1]);
  }
  return names;
}

export function checkDenylist(names) {
  return [...names].filter((n) => DENYLIST.some((re) => re.test(n))).map((n) => `telemetry package denied: ${n}`);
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
const names = lockfilePackageNames(readFileSync(arg('--lockfile') ?? 'pnpm-lock.yaml', 'utf8'));

const errors = [...checkLicences(all, prod), ...checkDenylist(names)];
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
    `${names.size} lockfile names, 0 on the telemetry denylist`,
);
