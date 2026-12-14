#!/usr/bin/env node
// Conservative PR and verified main-push stage selection. A policy change, unknown path or ambiguous diff runs everything.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';
import { pathToFileURL } from 'node:url';

const FULL = 'full';
const DOC = 'docs';
const TOOL = 'docs-tooling';
const DASH = 'dashboard';
const PRODUCT = 'product';
const tooling = new Set(['scripts/check-workspace-traceability.mjs', 'tests/ci/workspace-traceability.test.mjs']);
const research = new Set([
  'docs/research/competitor-research.md',
  'docs/research/ritm-feature-proposals.md',
  'docs/research/ritm-implementation-plan.md',
  'docs/research/ritm-execution-traceability.md',
  'docs/research/work/raw-features.md',
]);

// The existing public dashboard has no product backend. New, unclassified files (especially auth or network code)
// require full CI until their isolation is reviewed and this list is updated.
const dashboard = new Set([
  'docs/research/dashboard/app/index.html',
  'docs/research/dashboard/app/src/App.tsx',
  'docs/research/dashboard/app/src/components/Search.tsx',
  'docs/research/dashboard/app/src/components/SourceAudit.tsx',
  'docs/research/dashboard/app/src/components/ui.tsx',
  'docs/research/dashboard/app/src/copy.ts',
  'docs/research/dashboard/app/src/ctx.tsx',
  'docs/research/dashboard/app/src/data.ts',
  'docs/research/dashboard/app/src/main.tsx',
  'docs/research/dashboard/app/src/router.ts',
  'docs/research/dashboard/app/src/sourceSnapshot.ts',
  'docs/research/dashboard/app/src/theme.css',
  'docs/research/dashboard/app/src/views/Competitors.tsx',
  'docs/research/dashboard/app/src/views/Decisions.tsx',
  'docs/research/dashboard/app/src/views/Home.tsx',
  'docs/research/dashboard/app/src/views/Proposals.tsx',
  'docs/research/dashboard/app/src/views/Research.tsx',
  'docs/research/dashboard/app/src/views/Roadmap.tsx',
  'docs/research/dashboard/app/src/views/Trust.tsx',
  'docs/research/dashboard/app/src/views/decisions-store.ts',
  'docs/research/dashboard/app/src/views/DeliveryItem.tsx',
  // WS-19 read-only progress view and its text: static build-time data, no backend, network or planning imports.
  'docs/research/dashboard/app/src/views/Progress.tsx',
  'docs/research/dashboard/app/src/progressCopy.ts',
  // Public Workspace list logic and text: no backend, network or planning imports. Workspace.tsx and the
  // planning, network and gateway modules reach the private backend, so they stay full.
  'docs/research/dashboard/app/src/workspaceCopy.ts',
  'docs/research/dashboard/app/src/workspaceList.ts',
  'docs/research/dashboard/build-data.mjs',
  'docs/research/dashboard/design-tokens.css',
  'docs/research/dashboard/workspace/model/normalize.mjs',
  'docs/research/dashboard/workspace/model/progress.mjs',
  'docs/research/dashboard/e2e/smoke.spec.ts',
  'tests/research/plan-dashboard-data.test.ts',
  'tests/research/workspace-list.test.ts',
  'tests/research/workspace-shell.test.ts',
  'tests/research/workspace-normalization.test.mjs',
  'tests/ui/dashboard/workspace-detail.test.tsx',
  'tests/ui/dashboard/workspace-evidence.test.tsx',
  'tests/ui/dashboard/workspace-source-audit.test.tsx',
  'tests/ui/dashboard/workspace-progress.test.tsx',
]);

const product =
  /^src\/domains\/(?:identity|consent|food|strength|coaching|transfer)\/(?:model|data|ui)\/[\w./-]+\.(?:ts|tsx)$/;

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
    } else if (research.has(path) || dashboard.has(path)) {
      if (mode !== DOC && mode !== DASH) return FULL;
      mode = DASH;
    } else if (product.test(path)) {
      if (mode !== DOC && mode !== PRODUCT) return FULL;
      mode = PRODUCT;
    } else if (
      /^docs\/research\/dashboard\/(?:README\.md|workspace-specification\.md|workspace\/[^/]+\.md)$/.test(path) ||
      /^docs\/flow-(?:01|08)\/.+\.md$/.test(path) ||
      /^docs\/(?:backlog|gaps|gaps-archive)\.md$/.test(path) ||
      /^goals\/reports\/.+\.md$/.test(path) ||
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
  /^(?!supabase\/)(?:[^/]+\/)*[^/]+\.md$/,
  /^goals\//,
  /^\.claude\//,
  /^e2e\//,
  /^src\/(?:app|ui-kit)\//,
  /^src\/domains\/[^/]+\/(?:model|ui)\//,
  /^tests\/(?!integration\/)/,
  /^docs\/(?!.*\.(?:sql|psql)$)/,
];

// Repository files the S3 integration run loads: tests/integration, vitest.config.ts and their relative imports.
// An import that does not resolve throws, so the caller fails closed.
export function sqlClosure(root = '.') {
  const queue = [
    'vitest.config.ts',
    ...readdirSync(join(root, 'tests/integration')).map((f) => `tests/integration/${f}`),
  ];
  const seen = new Set();
  while (queue.length) {
    const file = queue.pop();
    if (seen.has(file)) continue;
    seen.add(file);
    const text = readFileSync(join(root, file), 'utf8');
    for (const [, spec] of text.matchAll(/(?:\bfrom|\bimport)\s*\(?\s*['"](\.{1,2}\/[^'"]+)['"]/g)) {
      const base = normalize(join(dirname(file), spec));
      const hit = [base, `${base}.ts`, `${base}.tsx`, `${base}.mjs`, `${base}/index.ts`].find(
        (c) => existsSync(join(root, c)) && statSync(join(root, c)).isFile(),
      );
      if (!hit) throw new Error(`sqlClosure: cannot resolve ${spec} from ${file}`);
      queue.push(hit);
    }
  }
  return seen;
}

export function needsSql(input, event, release = false, mainSafe = false, closure = sqlClosure()) {
  if (!trusted(event, release, mainSafe)) return true;
  const changed = paths(input);
  if (!changed) return true;
  return changed.some((path) => closure.has(path) || !SQL_FREE.some((re) => re.test(path)));
}

// Usage: impact-matcher.mjs [--sql] EVENT RELEASE MAIN_SAFE < `git diff --name-status -M`. With --sql it prints
// whether S3 must run (true or false) instead of the impact; any error prints true.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const sql = process.argv[2] === '--sql';
  const [event, release, mainSafe] = process.argv.slice(sql ? 3 : 2);
  const input = readFileSync(0, 'utf8');
  if (sql) {
    let result = true;
    try {
      result = needsSql(input, event, release === 'true', mainSafe === 'true');
    } catch (error) {
      console.error(String(error));
    }
    console.log(String(result));
  } else {
    console.log(classify(input, event, release === 'true', mainSafe === 'true'));
  }
}
