#!/usr/bin/env node
// The `verify` aggregate (WP-012; QG-01, D-608): the only required check. Reads `toJSON(needs)` from $NEEDS.
// Every stage must succeed. PR-only runtime skips follow the tested impact matcher (T-218); main and releases never skip.
// S0 and S1 never skip. A missing stage fails, so removing a job cannot pass silently.
import { pathToFileURL } from 'node:url';

export const STAGES = { changes: 'S0', static: 'S0', unit: 'S1', ui: 'S2', sql: 'S3', build: 'S4', e2e: 'S5' };
export const SKIPPABLE_WHEN_DOCS_ONLY = new Set(['ui', 'sql', 'build', 'e2e']);

export function evaluate(needs, event = 'push', release = false) {
  const impact = needs.changes?.outputs?.impact;
  const eligible = event === 'pull_request' && !release && needs.changes?.result === 'success';
  const docsOnly = eligible && ['docs', 'docs-tooling'].includes(impact);
  const dashboard = eligible && impact === 'dashboard';
  const lines = [];
  const failed = [];
  for (const [job, stage] of Object.entries(STAGES)) {
    const result = needs[job]?.result ?? 'missing';
    const prerequisites = ['changes', 'static', 'unit'].every((name) => needs[name]?.result === 'success');
    const permitted = (docsOnly && SKIPPABLE_WHEN_DOCS_ONLY.has(job)) || (dashboard && job === 'sql');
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
