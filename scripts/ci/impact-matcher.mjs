#!/usr/bin/env node
// Conservative PR and verified main-push stage selection. A policy change, unknown path or ambiguous diff runs everything.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';
import { isMain } from '../lib/is-main.mjs';

const FULL = 'full';
const DOC = 'docs';
const TOOL = 'docs-tooling';
const DASH = 'dashboard';
const PRODUCT = 'product';
const tooling = new Set(['scripts/check-workspace-traceability.mjs', 'tests/ci/workspace-traceability.test.mjs']);
// The research documents build-data.mjs reads.
const research = new Set([
  'docs/research/competitor-research.md',
  'docs/research/reps-feature-proposals.md',
  'docs/research/work/raw-features.md',
]);

// The plan dashboard is a static site with no backend: it reads only the datasets build-data.mjs publishes from the
// research documents and the planning store (planning/README.md). New, unclassified files (especially auth or network
// code) require full CI until their isolation is reviewed and this list is updated.
const dashboard = new Set([
  'docs/research/dashboard/app/index.html',
  'docs/research/dashboard/app/src/App.tsx',
  'docs/research/dashboard/app/src/components/Search.tsx',
  'docs/research/dashboard/app/src/components/planning.tsx',
  'docs/research/dashboard/app/src/components/ui.tsx',
  'docs/research/dashboard/app/src/copy.ts',
  'docs/research/dashboard/app/src/ctx.tsx',
  'docs/research/dashboard/app/src/data.ts',
  'docs/research/dashboard/app/src/edits.tsx',
  'docs/research/dashboard/app/src/main.tsx',
  // The one network door: same-origin dataset reads only, no backend client (D-WS-59).
  'docs/research/dashboard/app/src/network.ts',
  'docs/research/dashboard/app/src/planningExport.ts',
  'docs/research/dashboard/app/src/router.ts',
  'docs/research/dashboard/app/src/theme.css',
  'docs/research/dashboard/app/src/views/Competitors.tsx',
  'docs/research/dashboard/app/src/views/Epic.tsx',
  'docs/research/dashboard/app/src/views/Export.tsx',
  'docs/research/dashboard/app/src/views/Legal.tsx',
  'docs/research/dashboard/app/src/views/Milestones.tsx',
  'docs/research/dashboard/app/src/views/Questions.tsx',
  'docs/research/dashboard/app/src/views/Research.tsx',
  'docs/research/dashboard/app/src/views/Task.tsx',
  'docs/research/dashboard/build-data.mjs',
  'docs/research/dashboard/design-tokens.css',
  'docs/research/dashboard/e2e/smoke.spec.ts',
  'tests/research/plan-dashboard-data.test.ts',
  'tests/ui/dashboard/accesslint-all-views.test.tsx',
  'tests/ui/dashboard/dataset.ts',
  'tests/ui/dashboard/planning-views.test.tsx',
]);
// The planning store, its scripts and their tests feed the dashboard data; S1 (unit) and S0 (docs:check runs
// plan:check) always run, so a dashboard-only run still checks them.
const planning = [/^planning\/[^/]+\.(?:json|md)$/, /^scripts\/planning\/[^/]+\.mjs$/, /^tests\/planning\/[\w./-]+$/];

// Since Task 704b a domain's model and data live in packages/domain-<d>/src (ADR-032); its screens stay in apps/web.
const product =
  /^(?:apps\/web\/src\/domains\/(?:identity|consent|food|strength|coaching|transfer|social|discovery|health)\/(?:model|data|ui)|packages\/domain-(?:identity|measurement|consent|food|strength|coaching|transfer|social|discovery|health)\/src\/(?:model|data))\/[\w./-]+\.(?:ts|tsx)$/;

// Workspace files (ADR-032): every app and package, the workspace file and the TypeScript configs. Apart from the
// product source above they change what is built or checked, so they never qualify for a reduced run. Unknown paths
// fall through to the same answer; this names the case so a later documentation rule cannot swallow it.
const workspace = /^(?:apps\/[^/]+\/|packages\/[^/]+\/|pnpm-workspace\.yaml$|tsconfig(?:\.[\w-]+)?\.json$)/;

// Paths of an added or modified-only diff, or null when the diff is empty, large, renamed, deleted or malformed.
function paths(input) {
  const lines = input.replace(/\n$/, '').split('\n');
  if (lines.length === 0 || lines.length >= 300) return null;
  const out = [];
  for (const line of lines) {
    const parts = line.split('\t');
    if (parts.length !== 2 || !['A', 'M'].includes(parts[0])) return null;
    const path = parts[1];
    if (
      !path ||
      path !== path.trim() ||
      /["\\\r\n]/.test(path) ||
      path.split('/').some((part) => !part || part === '.' || part === '..')
    ) {
      return null;
    }
    out.push(path);
  }
  return out;
}

const trusted = (event, release, mainSafe) => !release && (event === 'pull_request' || (event === 'push' && mainSafe));

export function classify(input, event, release = false, mainSafe = false) {
  if (!trusted(event, release, mainSafe)) return FULL;
  const changed = paths(input);
  if (!changed) return FULL;
  let mode = DOC;
  for (const path of changed) {
    if (tooling.has(path)) {
      if (mode !== DOC && mode !== TOOL) return FULL;
      mode = TOOL;
    } else if (research.has(path) || dashboard.has(path) || planning.some((re) => re.test(path))) {
      if (mode !== DOC && mode !== DASH) return FULL;
      mode = DASH;
    } else if (product.test(path)) {
      if (mode !== DOC && mode !== PRODUCT) return FULL;
      mode = PRODUCT;
    } else if (workspace.test(path)) {
      return FULL;
    } else if (
      /^docs\/research\/dashboard\/(?:README\.md|workspace-specification\.md|workspace\/[^/]+\.md)$/.test(path) ||
      /^docs\/flow-(?:01|08)\/.+\.md$/.test(path) ||
      /^docs\/(?:backlog|gaps|gaps-archive)\.md$/.test(path) ||
      /^goals\/reports\/.+\.md$/.test(path) ||
      /^goals\/[^/]+\.md$/.test(path) ||
      path === 'docs/goal-progress.md' ||
      /^docs\/(?:adr|adr-done|apf|baseline|migration|runbooks)\/.+\.md$/.test(path) ||
      /^docs\/(?:flow-0[1-5]|flow-0[7-9]|flow-1[0-2])\/.+\.(?:md|html|png|json|csv)$/.test(path) ||
      /^docs\/ui-inventory\/.+\.(?:html|md|json)$/.test(path) ||
      /^docs\/research\/(?!dashboard\/).+\.(?:md|png)$/.test(path) ||
      /^\.claude\/(?:skills|agents)\/.+/.test(path) ||
      /^\.claude\/vendored-[\w-]+\.(?:json|md)$/.test(path) ||
      /^goals\/.+\.(?:md|json)$/.test(path) ||
      path === 'CLAUDE.md' ||
      path === 'AGENTS.md' ||
      path === '.github/pull_request_template.md' ||
      path === 'README.md'
    ) {
      // Only explicitly recognized documentation paths qualify.
    } else {
      return FULL;
    }
  }
  return mode;
}

// S3 runs pgTAP from supabase/ and the integration tests of tests/integration on the local stack (D-722). A path
// outside these patterns, or one the integration tests import (directly or through vitest.config.ts), needs S3.
const SQL_FREE = [
  /^planning\//,
  /^apps\/mobile\//,
  /^(?!supabase\/)(?:[^/]+\/)*[^/]+\.md$/,
  /^goals\//,
  /^\.claude\//,
  /^e2e\//,
  /^apps\/web\/src\/(?:app|ui-kit)\//,
  /^apps\/web\/src\/domains\/[^/]+\/(?:model|ui)\//,
  /^packages\/domain-[^/]+\/src\/model\//,
  /^tests\/(?!integration\/)/,
  /^docs\/(?!.*\.(?:sql|psql)$)/,
];

// The workspace packages by name: `@reps/<p>[/<sub>]` resolves through the package's `exports` map (ADR-032).
function workspacePackages(root) {
  const byName = new Map();
  for (const dir of readdirSync(join(root, 'packages'))) {
    const manifest = join(root, 'packages', dir, 'package.json');
    if (!existsSync(manifest)) continue;
    const { name, exports } = JSON.parse(readFileSync(manifest, 'utf8'));
    if (name) byName.set(name, { dir: `packages/${dir}`, exports: exports ?? {} });
  }
  return byName;
}

// The repository path a `@reps/*` specifier loads, or undefined when no `exports` entry matches.
function resolveWorkspace(spec, packages) {
  const [, name, sub] = /^(@reps\/[^/]+)(?:\/(.+))?$/.exec(spec) ?? [];
  const pkg = name && packages.get(name);
  if (!pkg) return undefined;
  const key = sub ? `./${sub}` : '.';
  let target = typeof pkg.exports === 'string' ? (key === '.' ? pkg.exports : undefined) : pkg.exports[key];
  if (target === undefined && sub && typeof pkg.exports === 'object') {
    const wildcard = pkg.exports['./*'];
    if (typeof wildcard === 'string') target = wildcard.replace('*', sub);
  }
  return typeof target === 'string' ? normalize(join(pkg.dir, target)) : undefined;
}

// The files `entries` load: their relative and `@reps/*` workspace imports, followed while `follow` accepts the path.
// An import that does not resolve throws, so the caller fails closed.
function importClosure(root, entries, follow = () => true) {
  const packages = workspacePackages(root);
  const queue = [...entries];
  const seen = new Set();
  while (queue.length) {
    const file = queue.pop();
    if (seen.has(file)) continue;
    seen.add(file);
    const text = readFileSync(join(root, file), 'utf8');
    for (const [, spec] of text.matchAll(/(?:\bfrom|\bimport)\s*\(?\s*['"]((?:\.{1,2}|@reps)\/[^'"]+)['"]/g)) {
      const base = spec.startsWith('@reps/') ? resolveWorkspace(spec, packages) : normalize(join(dirname(file), spec));
      if (base === undefined) throw new Error(`importClosure: cannot resolve ${spec} from ${file}`);
      const hit = [base, `${base}.ts`, `${base}.tsx`, `${base}.mjs`, `${base}/index.ts`].find(
        (c) => existsSync(join(root, c)) && statSync(join(root, c)).isFile(),
      );
      if (!hit) throw new Error(`importClosure: cannot resolve ${spec} from ${file}`);
      if (follow(hit)) queue.push(hit);
    }
  }
  return seen;
}

// Repository files the S3 integration run loads: tests/integration, vitest.config.ts and their relative and `@reps/*`
// workspace imports (Task 809).
export function sqlClosure(root = '.') {
  return importClosure(root, [
    'vitest.config.ts',
    ...readdirSync(join(root, 'tests/integration')).map((f) => `tests/integration/${f}`),
  ]);
}

export function needsSql(input, event, release = false, mainSafe = false, closure = sqlClosure()) {
  if (!trusted(event, release, mainSafe)) return true;
  const changed = paths(input);
  if (!changed) return true;
  return changed.some((path) => closure.has(path) || !SQL_FREE.some((re) => re.test(path)));
}

// S4 `mobile` (Task 706, ADR-032 phase 5) bundles apps/mobile with Metro and checks the tokens and the mobile config.
// It runs unless every changed path is known to be unreachable from the app: apps/mobile, packages/* (tokens, ui-native,
// shared, i18n, device, backend, the domains), the lockfile, the root and workspace configs, the workflow and unknown
// paths all fall through to "run". Fail closed, like S3. The files `pnpm check:mobile` reads outside apps/mobile (the
// runbook that lists the placeholders and the secret patterns of scan-secrets.mjs) also run it.
const MOBILE_FREE = [
  /^(?!apps\/mobile\/|docs\/runbooks\/mobile-build\.md$)(?:[^/]+\/)*[^/]+\.md$/,
  /^goals\//,
  /^\.claude\//,
  /^e2e\//,
  /^supabase\//,
  /^planning\//,
  // A mobile test reads the web's feature flags, so that one web file runs S4 mobile.
  /^apps\/web\/(?!src\/app\/features\.ts$)/,
  /^docs\/(?!runbooks\/mobile-build\.md$)/,
  /^tests\//,
  /^scripts\/(?!check-mobile\.mjs$|check-licences\.mjs$|scan-secrets\.mjs$)/,
];

export function needsMobile(input, event, release = false, mainSafe = false) {
  if (!trusted(event, release, mainSafe)) return true;
  const changed = paths(input);
  if (!changed) return true;
  return changed.some((path) => !MOBILE_FREE.some((re) => re.test(path)));
}

// S1 and S2 (owner request 2026-12-28): a trusted diff may run only the tests its files reach through imports
// (`vitest related`) plus the tests that read files. That is safe only for source, test, stylesheet and documentation
// files, and for the SQL files, repository scripts, mobile and browser tests, agent files and other workflows, which a
// Vitest test only reads, starts or imports (owner request 2026-12-30); the lockfile, manifests, configs, workflows, scripts/ci/, shared test helpers and unknown paths run every
// test.
const NARROWABLE = [
  /^apps\/web\/src\/.+\.(?:tsx?|css)$/,
  /^apps\/mobile\/(?:app|src)\/.+\.tsx?$/,
  /^packages\/[^/]+\/src\/.+\.tsx?$/,
  /^tests\/.+\.test\.(?:tsx?|mjs)$/,
  /^(?!supabase\/).+\.md$/,
  /^(?:docs|goals|planning)\/(?!(?:.*\/)?(?:package|tsconfig(?:\.[\w-]+)?)\.json$).+\.(?:json|html|png|csv)$/,
  /^supabase\/(?:migrations|tests|demo)\/.+\.(?:sql|psql|json)$/,
  /^scripts\/(?!ci\/).+\.mjs$/,
  /^scripts\/ops\/data\/.+\.(?:json|tsv|csv)$/,
  /^apps\/mobile\/tests\/.+\.tsx?$/, // jest-expo, run by S4 mobile
  /^e2e\/.+\.ts$/,
  /^\.claude\/.+\.(?:json|sh|mjs)$/,
  /^\.github\/workflows\/(?!ci\.yml$).+\.yml$/,
  /^docs\/research\/dashboard\/(?:app\/src\/.+\.(?:tsx?|css)|build-data\.mjs)$/,
];

// What every test run loads before any test: the Vitest config and the jsdom setup file, with their imports.
export function setupClosure(root = '.') {
  return importClosure(root, ['vitest.config.ts', 'tests/ui/setup.ts']);
}

export function needsAllTests(input, event, release = false, mainSafe = false, closure = setupClosure()) {
  if (!trusted(event, release, mainSafe)) return true;
  const changed = paths(input);
  if (!changed) return true;
  return changed.some((path) => closure.has(path) || !NARROWABLE.some((re) => re.test(path)));
}

// A test that reads files, starts a process or lints with the repository's ESLint config guards something it has no import edge to (boundaries, workflows, CSS).
const READS = /from\s+['"](?:(?:node:)?(?:fs|fs\/promises|child_process)|eslint)['"]|import\.meta\.glob|\?raw['"]/;
// Whole folders of guards, run whatever their imports say.
const GUARD_DIRS = /^tests\/(?:architecture|ci|docs)\//;

// The Vitest test files that run on every affected-only run: the guard folders, and every test that reads files itself
// or through a helper outside apps/ and packages/ (tests/, scripts/, docs/).
export function alwaysRunTests(root = '.') {
  const tests = readdirSync(join(root, 'tests'), { recursive: true, encoding: 'utf8' })
    .map((f) => `tests/${f.replaceAll('\\', '/')}`)
    .filter((f) => /\.test\.(?:tsx?|mjs)$/.test(f) && !/^tests\/(?:build|integration)\//.test(f));
  const follow = (file) => !/^(?:apps|packages)\//.test(file);
  return tests
    .filter(
      (test) =>
        GUARD_DIRS.test(test) ||
        [...importClosure(root, [test], follow)].some(
          (f) => follow(f) && READS.test(readFileSync(join(root, f), 'utf8')),
        ),
    )
    .sort();
}

// Usage: impact-matcher.mjs [--sql|--mobile|--tests] EVENT RELEASE MAIN_SAFE < `git diff --name-status -M`. With --sql it prints
// whether S3 must run, with --mobile whether S4 mobile must run, with --tests whether S1 and S2 must run every test
// (true or false), instead of the impact; any error prints true.
if (isMain(import.meta.url)) {
  const flag = ['--sql', '--mobile', '--tests'].includes(process.argv[2]) ? process.argv[2] : undefined;
  const [event, release, mainSafe] = process.argv.slice(flag ? 3 : 2);
  const input = readFileSync(0, 'utf8');
  if (flag) {
    let result = true;
    try {
      const decide = { '--sql': needsSql, '--mobile': needsMobile, '--tests': needsAllTests }[flag];
      result = decide(input, event, release === 'true', mainSafe === 'true');
    } catch (error) {
      console.error(String(error));
    }
    console.log(String(result));
  } else {
    console.log(classify(input, event, release === 'true', mainSafe === 'true'));
  }
}
