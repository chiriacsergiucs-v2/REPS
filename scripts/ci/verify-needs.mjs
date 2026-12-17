#!/usr/bin/env node
// The `verify` aggregate (WP-012; QG-01, D-608): the only required check. Reads `toJSON(needs)` from $NEEDS.
// Every required stage must succeed. Only the tested impact matcher (T-218) can exempt isolated runtime stages.
// S0 and S1 never skip. A missing stage fails, so removing a job cannot pass silently.
import { pathToFileURL } from 'node:url';

export const STAGES = {
  changes: 'S0',
  static: 'S0',
  unit: 'S1',
  ui: 'S2',
  sql: 'S3',
  build: 'S4',
  mobile: 'S4',
  dashboard_build: 'S4',
  e2e: 'S5',
  dashboard_e2e: 'S5',
};
// Owner decision 2026-12-14 (G-124): browser E2E is paused in CI until the first production release. A skipped
// E2E stage passes except for a release run, where it stays required. Set to false to reinstate it everywhere.
export const E2E_PAUSED = true;
const E2E_JOBS = new Set(['e2e', 'dashboard_e2e']);
export const SKIPPABLE_WHEN_DOCS_ONLY = new Set([
  'ui',
  'sql',
  'build',
  'mobile',
  'dashboard_build',
  'e2e',
  'dashboard_e2e',
]);

export function evaluate(needs, event = 'push', release = false) {
  const impact = needs.changes?.outputs?.impact;
  const eligible =
    !release &&
    needs.changes?.result === 'success' &&
    (event === 'pull_request' || (event === 'push' && needs.changes.outputs?.main_safe === 'true'));
  const docsOnly = eligible && ['docs', 'docs-tooling'].includes(impact);
  const dashboard = eligible && impact === 'dashboard';
  const product = eligible && impact === 'product';
  // D-722: the matcher found no changed path that reaches the SQL or local-stack integration tests.
  const noSql = eligible && needs.changes?.outputs?.sql === 'false';
  // Task 706: the matcher found no changed path that reaches the Expo bundle, the tokens or the mobile config.
  const noMobile = eligible && needs.changes?.outputs?.mobile === 'false';
  const lines = [];
  const failed = [];
  for (const [job, stage] of Object.entries(STAGES)) {
    const result = needs[job]?.result ?? 'missing';
    const prerequisites = ['changes', 'static', 'unit'].every((name) => needs[name]?.result === 'success');
    const permitted =
      (docsOnly && SKIPPABLE_WHEN_DOCS_ONLY.has(job)) ||
      (dashboard && ['sql', 'build', 'mobile', 'e2e'].includes(job)) ||
      (product && ['dashboard_build', 'dashboard_e2e'].includes(job)) ||
      (noSql && job === 'sql') ||
      (noMobile && job === 'mobile') ||
      (E2E_PAUSED && !release && E2E_JOBS.has(job));
    const ok = result === 'success' || (result === 'skipped' && prerequisites && permitted);
    lines.push(`${ok ? 'ok  ' : 'FAIL'} ${stage} ${job}: ${result}`);
    if (!ok) failed.push(job);
  }
  return { docsOnly, failed, lines };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  let needs;
  try {
    needs = JSON.parse(process.env.NEEDS ?? '');
  } catch {
    console.error('verify: NEEDS is not JSON; failing closed');
    process.exit(1);
  }
  const { docsOnly, failed, lines } = evaluate(needs, process.env.EVENT, process.env.RELEASE === 'true');
  console.log(`impact: ${needs.changes?.outputs?.impact ?? 'unknown'}; documentation/tooling exemption: ${docsOnly}`);
  console.log(lines.join('\n'));
  if (failed.length) {
    console.error(`verify: FAIL (${failed.join(', ')})`);
    process.exit(1);
  }
  console.log('verify: every required stage passed');
}
