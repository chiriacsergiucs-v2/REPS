#!/usr/bin/env node
// Conservative PR-only stage selection. A policy change, unknown path or ambiguous diff runs everything.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const FULL = 'full';
const DOC = 'docs';
const TOOL = 'docs-tooling';
const DASH = 'dashboard';
const tooling = new Set([
  'scripts/check-workspace-traceability.mjs',
  'tests/ci/workspace-traceability.test.mjs',
]);
const research = new Set([
  'docs/research/competitor-research.md',
  'docs/research/ritm-feature-proposals.md',
  'docs/research/ritm-implementation-plan.md',
  'docs/research/ritm-execution-traceability.md',
  'docs/research/work/raw-features.md',
]);

export function classify(input, event, release = false) {
  if (event !== 'pull_request' || release) return FULL;
  const lines = input.trimEnd().split('\n');
  if (lines.length === 0 || lines.length >= 300) return FULL;
  let mode = DOC;
  for (const line of lines) {
    const parts = line.split('\t');
    if (parts.length !== 2 || !['A', 'M'].includes(parts[0])) return FULL;
    const path = parts[1];
    if (!path || /["\\\r\n]/.test(path) || path.split('/').some((part) => !part || part === '.' || part === '..')) {
      return FULL;
    }
    if (tooling.has(path)) {
      if (mode === DASH) return FULL;
      mode = TOOL;
    } else if (research.has(path) || /^docs\/research\/dashboard\/app\/src\/.+\.(ts|tsx|css)$/.test(path)) {
      if (mode === TOOL) return FULL;
      mode = DASH;
    } else if (
      /^docs\/research\/dashboard\/(?:README\.md|workspace-specification\.md|workspace\/[^/]+\.md)$/.test(path) ||
      /^docs\/flow-\d{2}\/.+\.md$/.test(path) ||
      /^docs\/(?:backlog|gaps|gaps-archive)\.md$/.test(path) ||
      /^goals\/reports\/.+\.md$/.test(path) ||
      path === 'README.md'
    ) {
      // Governance, requirements and release files can affect generated inputs or verification.
      if (/^docs\/flow-(?:02|03|04|05|06|07|09|10)\//.test(path)) return FULL;
    } else {
      return FULL;
    }
  }
  return mode;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log(classify(readFileSync(0, 'utf8'), process.argv[2], process.argv[3] === 'true'));
}
