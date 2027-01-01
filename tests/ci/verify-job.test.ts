// QG-01, D-608: the single `verify` job fails on any failed step and never skips a stage without a matcher verdict.
// The step conditions of ci.yml are evaluated as written, so a changed condition changes these results.
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';

const ci = readFileSync('.github/workflows/ci.yml', 'utf8');
const verify = ci.slice(ci.indexOf('\n  verify:\n'));
const steps = verify
  .split(/\n(?= {6}(?:- |# ))/)
  .filter((block) => /^ {6}- /.test(block))
  .map((block) => ({
    id: /^ {6}(?:- | {2})id: (\w+)$/m.exec(block)?.[1],
    condition: /^ {6}(?:- | {2})if: (.+)$/m.exec(block)?.[1],
    block,
  }));
type Scenario = {
  outputs?: Record<string, string>;
  classified?: string;
  failed?: string[];
  cancelled?: boolean;
  event?: string;
  base?: string;
};

/** Which step ids run, walking the job in order with GitHub's status-function rules. */
function run({
  outputs = {},
  classified = 'success',
  failed = [],
  cancelled = false,
  event = 'pull_request',
  base = 'main',
}: Scenario) {
  const state: Record<string, { outcome: string }> = {};
  const ran: string[] = [];
  let green = true;
  for (const [index, { id, condition }] of steps.entries()) {
    let expression = (condition ?? 'success()').replace(/^\$\{\{ (.*) \}\}$/, '$1');
    if (!/\b(?:always|cancelled|success|failure)\(\)/.test(expression)) expression = `success() && (${expression})`;
    const js = expression
      .replace(/needs\.changes\.outputs\.(\w+)/g, (_, k) => JSON.stringify(outputs[k] ?? ''))
      .replace(/needs\.changes\.result/g, JSON.stringify(classified))
      .replace(/steps\.(\w+)\.(?:outcome|conclusion)/g, (_, k) => JSON.stringify(state[k]?.outcome ?? 'skipped'))
      .replace(/github\.event_name/g, JSON.stringify(event))
      .replace(/github\.event\.pull_request\.base\.ref/g, JSON.stringify(base))
      .replace(/github\.ref\b/g, JSON.stringify('refs/heads/main'));
    // Evaluates the workflow's own expression; the input is this repository's file.
    // eslint-disable-next-line no-new-func
    const result = new Function('always', 'cancelled', 'success', `return (${js});`)(
      () => true,
      () => cancelled,
      () => green && !cancelled,
    ) as boolean;
    const name = id ?? `#${index}`;
    if (!result) {
      state[name] = { outcome: 'skipped' };
      continue;
    }
    const outcome = failed.includes(name) || name === 'classified' ? 'failure' : 'success';
    state[name] = { outcome };
    if (outcome === 'failure' && !/continue-on-error: true/.test(steps[index]?.block ?? '')) green = false;
    ran.push(name);
  }
  return { ran, green };
}

const STATIC = ['static'];
const SQL = ['immutable', 'stack', 'applied', 'sql', 'integration', 'log_scan', 'stack_stop'];
const BUILD = ['build', 'size_report', 'size_budget', 'build_secrets', 'web_dist', 'bundle_tests'];
// Moved to post-merge.yml (owner decision 2026-12-30); `verify` must not run them.
const MOVED = [
  'docs',
  'agent_files',
  'ids',
  'quarantine',
  'maestro',
  'tokens',
  'dashboard',
  'dashboard_scan',
  'dashboard_e2e',
];
const MOBILE = ['mobile_config', 'mobile_tests', 'mobile_export', 'leave_out'];
const E2E = ['browser', 'e2e_stack', 'e2e_build', 'e2e'];
const full = { impact: 'full', sql: 'true', mobile: 'true', e2e: 'false' };
const ran = (scenario: Scenario, ids: string[]) => ids.filter((id) => run(scenario).ran.includes(id));
const all = [...STATIC, 'unit', 'ui', ...SQL, ...BUILD, ...MOBILE];

describe('verify job', () => {
  test('is the job after `changes` and the `ui` shards, named verify, and runs even when `changes` did not succeed', () => {
    const jobs = [...ci.slice(ci.indexOf('\njobs:\n')).matchAll(/^ {2}([\w-]+):\n/gm)].map((m) => m[1]);
    expect(jobs).toEqual(['changes', 'ui', 'verify']);
    expect(verify).toMatch(/\n {4}name: verify\n {4}needs: \[changes, ui\]\n/);
    expect(verify).toMatch(/\n {4}if: always\(\)\n/);
    for (const result of ['failure', 'cancelled', 'skipped']) expect(run({ classified: result }).green).toBe(false);
  });

  test('P: a full change runs every stage, with E2E paused (G-124)', () => {
    expect(ran({ outputs: full }, [...all, ...E2E])).toEqual(all);
  });

  test('P: a release or manual run also runs both E2E stages', () => {
    const outputs = { ...full, e2e: 'true' };
    expect(ran({ outputs }, E2E)).toEqual(E2E);
    expect(run({ outputs }).green).toBe(true);
  });

  test('N: missing or unknown matcher outputs run everything', () => {
    for (const outputs of [{}, { impact: 'unknown' }])
      expect(ran({ outputs }, [...all, ...E2E])).toEqual([...all, ...E2E]);
  });

  test('N: a failure in any gate step fails the job', () => {
    const outputs = { ...full, e2e: 'true' };
    for (const id of [...all, ...E2E, 'setup'].filter((i) => i !== 'stack_stop')) {
      expect(run({ outputs, failed: [id] }), id).toMatchObject({ green: false });
    }
    expect(steps.filter((s) => s.block.includes('continue-on-error'))).toEqual([]);
  });

  test('P: one failed check does not hide the others, but E2E needs a clean run', () => {
    const outputs = { ...full, e2e: 'true' };
    expect(ran({ outputs, failed: ['static'] }, all)).toEqual(all);
    expect(ran({ outputs, failed: ['static'] }, E2E)).toEqual([]);
  });

  test('P: docs-only and tooling changes keep S0 and S1 and skip the runtime stages', () => {
    for (const impact of ['docs', 'docs-tooling']) {
      const outputs = { impact, sql: 'false', mobile: 'false', e2e: 'false' };
      expect(ran({ outputs }, [...all, ...E2E])).toEqual([...STATIC, 'unit']);
    }
  });

  test('P: dashboard changes skip the product runtime', () => {
    const outputs = { impact: 'dashboard', sql: 'false', mobile: 'false', e2e: 'true' };
    expect(ran({ outputs }, [...all, ...E2E])).toEqual([...STATIC, 'unit', 'ui', 'browser']);
  });

  test('P: the moved checks are not in verify', () => {
    expect(steps.map((s) => s.id).filter((id) => id && MOVED.includes(id))).toEqual([]);
  });

  test('P: the sql and mobile verdicts exempt only their own stage (D-722, Task 706)', () => {
    expect(ran({ outputs: { ...full, sql: 'false' } }, all)).toEqual(all.filter((id) => !SQL.includes(id)));
    expect(ran({ outputs: { ...full, mobile: 'false' } }, all)).toEqual(all.filter((id) => !MOBILE.includes(id)));
  });

  test('P: a merge its pull request verified runs no check and stays green; any other verdict runs them', () => {
    const outputs = { ...full, verified: 'true' };
    expect(ran({ outputs, event: 'push' }, ['setup', ...all, ...E2E, 'tree'])).toEqual([]);
    expect(run({ outputs, event: 'push' }).green).toBe(true);
    for (const verified of ['false', '', 'True'])
      expect(ran({ outputs: { ...full, verified }, event: 'push' }, all)).toEqual(all);
    // Fail closed: false unless the script printed exactly true.
    expect(ci).toMatch(/\n {10}verified=false\n/);
    expect(ci).toContain('[ "$verified" = true ] || verified=false');
  });

  test('P: only a green run of a pull request into main records its verified files', () => {
    expect(ran({ outputs: full }, ['tree'])).toEqual(['tree']);
    expect(ran({ outputs: full, event: 'push' }, ['tree'])).toEqual([]);
    expect(ran({ outputs: full, base: 'feature' }, ['tree'])).toEqual([]);
    expect(ran({ outputs: full, failed: ['ui'] }, ['tree'])).toEqual([]);
  });

  test('P: the second pass over the SQL tests runs only after a failure', () => {
    expect(ran({ outputs: full }, ['sql_summary'])).toEqual([]);
    expect(ran({ outputs: full, failed: ['sql'] }, ['sql_summary'])).toEqual(['sql_summary']);
  });

  test('P: the leave-out check reads the export made just before it', () => {
    expect(steps.find((s) => s.id === 'leave_out')?.block).toContain('--on apps/mobile/dist');
    expect(ran({ outputs: full, failed: ['mobile_export'] }, ['leave_out'])).toEqual([]);
  });

  test('no condition starts with a bare `!`, which YAML reads as a tag', () => {
    expect(ci).not.toMatch(/^\s*(?:- )?if: !/m);
  });

  test('the log-marker scan follows both SQL test steps and runs before the stack stops', () => {
    const ids = steps.map((s) => s.id);
    expect(ids.indexOf('log_scan')).toBeGreaterThan(ids.indexOf('integration'));
    expect(ids.indexOf('stack_stop')).toBeGreaterThan(ids.indexOf('log_scan'));
    expect(ran({ outputs: full, failed: ['sql'] }, ['integration', 'log_scan', 'stack_stop'])).toEqual([
      'log_scan',
      'stack_stop',
    ]);
  });

  test('reports are uploaded and summarised after a failure, and one checkout and install serve the job', () => {
    expect(verify).toContain('name: test-report\n');
    expect(verify).toContain('STEPS: ${{ toJSON(steps) }}');
    expect(verify).toContain('run: node scripts/ci/report-failures.mjs reports');
    expect(verify.match(/uses: actions\/checkout@/g)).toHaveLength(1);
    expect(verify.match(/uses: \.\/\.github\/actions\/setup/g)).toHaveLength(1);
  });

  test('the size report is kept only from a main push whose build passed (T-201)', () => {
    const post = readFileSync('.github/workflows/post-merge.yml', 'utf8');
    const upload = post.slice(post.indexOf('- name: Keep this size report'));
    expect(upload).toContain("steps.size_report.outcome == 'success'");
    expect(upload).toContain("github.event_name == 'push'");
    expect(upload).toContain('name: bundle-size-main\n');
    expect(post).toMatch(/\n {2}push:\n {4}branches: \[main\]\n/);
  });

  test('a weekly schedule exists and, like a manual run, narrows nothing', () => {
    expect(ci).toMatch(/\n {2}schedule:\n {4}- cron: '\d+ \d+ \* \* \d'\n/);
    // Only pull_request and push set a diff base; the defaults (run everything) stand for the other events.
    expect(ci).toMatch(/\n {10}all_tests=true\n/);
    expect(ci).toContain('[ "$all_tests" = false ] || all_tests=true');
  });
});
