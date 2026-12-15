// DP-05 (WS-18, WS-19): the explicit PT→WP mapping validator and the verified-progress projection.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { beforeAll, describe, expect, test } from 'vitest';
import { checkMapping, readGitRevision } from '../../scripts/check-workspace-traceability.mjs';
import { MAPPING_PATH, planTaskIds, validateMapping } from '../../docs/research/dashboard/workspace/model/mapping.mjs';
import { planMilestoneGates } from '../../docs/research/dashboard/workspace/model/milestone-evidence.mjs';
import {
  hasReference,
  ledgerRecords,
  parseLedger,
  projectProgress,
  ratio,
} from '../../docs/research/dashboard/workspace/model/progress.mjs';

const sha = 'c'.repeat(40);
const sources = {
  'docs/source.md':
    'The tasks map onto packages: PT-001 to WP-010, and PT-002 to WP-011.\nPT-003 shares T-131 with WP-012.',
};
const known = {
  tasks: new Set(['PT-001', 'PT-002', 'PT-003']),
  packages: new Set(['WP-010', 'WP-011', 'WP-012']),
  readSource: (path) => sources[path] ?? null,
  // G-127: the cited revision is read from history; only `sha` is a commit in this fixture history.
  readRevision: (revision, path) =>
    revision === sha ? { commit: true, text: sources[path] ?? null } : { commit: false, shallow: false },
};
const entry = (task, pkg, quote, extra = {}) => ({
  task,
  package: pkg,
  basis: 'explicit-source-statement',
  source: { path: 'docs/source.md', revision: sha, quote },
  recordedBy: 'test fixture',
  approval: { state: 'pending' },
  ...extra,
});
const doc = (...mappings) => ({ schemaVersion: 1, revision: 1, mappings });
const approvedBy = { approval: { state: 'owner-approved', date: '2026-12-14' } };

describe('WS-18 explicit PT→WP mapping', () => {
  test('WS-T-18 the repository mapping is explicit, provenance-bearing and valid; the check runs it', () => {
    const mapping = JSON.parse(readFileSync(MAPPING_PATH, 'utf8'));
    expect(checkMapping()).toEqual([]);
    for (const item of mapping.mappings) {
      expect(item.basis).toBe('explicit-source-statement');
      expect(item.source.revision).toMatch(/^[0-9a-f]{40}$/);
      expect(item.source.quote).toContain(item.task);
      expect(item.source.quote).toContain(item.package);
    }
    // A mapping whose provenance no longer matches its source fails the same check.
    const broken = structuredClone(mapping);
    broken.mappings[0].source.quote = `${broken.mappings[0].task} to WP-001`;
    const tasks = planTaskIds(readFileSync('docs/research/ritm-implementation-plan.md', 'utf8'));
    const packages = new Set(JSON.parse(readFileSync('docs/flow-07/work-packages.json', 'utf8')).map((p) => p.id));
    const readSource = (path) => readFileSync(path, 'utf8');
    expect(validateMapping(broken, { tasks, packages, readSource, readRevision: readGitRevision })).toEqual(
      expect.arrayContaining([
        `mapping 1: source quote does not name ${mapping.mappings[0].task} and ${mapping.mappings[0].package}`,
        'mapping 1: source quote not found in docs/research/ritm-execution-traceability.md',
      ]),
    );
  });

  test('WS-T-18-01 a mapping needs a source statement that names both ids and is present in the cited file', () => {
    expect(validateMapping(doc(entry('PT-001', 'WP-010', 'PT-001 to WP-010')), known)).toEqual([]);
    expect(validateMapping(doc(entry('PT-001', 'WP-010', 'PT-001 to WP-099 maybe')), known)).toEqual(
      expect.arrayContaining([
        'mapping 1: source quote does not name PT-001 and WP-010',
        'mapping 1: source quote not found in docs/source.md',
      ]),
    );
    const missing = entry('PT-001', 'WP-010', 'PT-001 to WP-010');
    missing.source = { ...missing.source, path: 'docs/absent.md' };
    expect(validateMapping(doc(missing), known)).toContain('mapping 1: unreadable source docs/absent.md');
    const badRevision = entry('PT-001', 'WP-010', 'PT-001 to WP-010');
    badRevision.source = { ...badRevision.source, revision: 'main' };
    expect(validateMapping(doc(badRevision), known)).toContain(
      'mapping 1: source revision must be a 40-character commit sha',
    );
    expect(validateMapping(doc(entry('PT-404', 'WP-010', 'PT-404 to WP-010')), known)).toContain(
      'mapping 1: unknown task PT-404',
    );
  });

  test('WS-T-18-02 shared feature or test references never make a mapping', () => {
    // PT-003 and WP-012 share T-131 in the source; that co-reference is not a statement that one executes the other.
    expect(validateMapping(doc(entry('PT-003', 'WP-012', 'T-131')), known)).toContain(
      'mapping 1: source quote does not name PT-003 and WP-012',
    );
    for (const basis of ['shared-test-id', 'shared-feature-id', 'text-similarity']) {
      expect(
        validateMapping(doc(entry('PT-003', 'WP-012', 'PT-003 shares T-131 with WP-012', { basis })), known),
      ).toContain(`mapping 1: inferred mapping rejected (basis ${basis})`);
    }
    const inferred = { ...entry('PT-001', 'WP-010', 'PT-001 to WP-010'), inferredFrom: 'F-017' };
    expect(validateMapping(doc(inferred), known)).toContain(
      'mapping 1: invalid entry keys (no inferred or extra fields)',
    );
  });

  test('WS-T-18-03 ambiguous mappings are rejected', () => {
    expect(
      validateMapping(
        doc(entry('PT-001', 'WP-010', 'PT-001 to WP-010'), entry('PT-001', 'WP-011', 'PT-002 to WP-011')),
        known,
      ),
    ).toContain('mapping 2: ambiguous mapping PT-001 (WP-010 and WP-011)');
    const sourcesTwo = { 'docs/source.md': 'PT-001 to WP-010 or WP-011' };
    expect(
      validateMapping(doc(entry('PT-001', 'WP-010', 'PT-001 to WP-010 or WP-011')), {
        ...known,
        readSource: (path) => sourcesTwo[path] ?? null,
      }),
    ).toContain('mapping 1: ambiguous source quote names several packages');
  });

  test('G-127 the cited source revision is a commit in history that holds the file and the quote', () => {
    const calls = [];
    const spy = {
      ...known,
      readRevision: (revision, path) => {
        calls.push(revision);
        return known.readRevision(revision, path);
      },
    };
    const at = (revision) => {
      const item = entry('PT-001', 'WP-010', 'PT-001 to WP-010');
      item.source = { ...item.source, revision };
      return doc(item);
    };
    expect(validateMapping(at(sha), spy)).toEqual([]);
    // Unknown sha: a well-formed sha that names no commit in history.
    expect(validateMapping(at('d'.repeat(40)), spy)).toContain(
      `mapping 1: source revision ${'d'.repeat(40)} is not a commit in the repository history`,
    );
    // Malformed sha: rejected before git is asked.
    calls.length = 0;
    expect(validateMapping(at('C'.repeat(40)), spy)).toContain(
      'mapping 1: source revision must be a 40-character commit sha',
    );
    expect(calls).toEqual([]);
    // A shallow history cannot prove the revision: a typed failure, never a pass.
    expect(
      validateMapping(at('d'.repeat(40)), { ...known, readRevision: () => ({ commit: false, shallow: true }) }),
    ).toContain(`mapping 1: source revision ${'d'.repeat(40)} unavailable (shallow history; fetch full history)`);
    // The file must exist at the revision and hold the quote there.
    expect(validateMapping(at(sha), { ...known, readRevision: () => ({ commit: true, text: null }) })).toContain(
      `mapping 1: source docs/source.md absent at revision ${sha}`,
    );
    expect(
      validateMapping(at(sha), { ...known, readRevision: () => ({ commit: true, text: 'PT-001 only' }) }),
    ).toContain(`mapping 1: source quote not found in docs/source.md at revision ${sha}`);
    // Without a revision reader the check fails instead of being skipped.
    const noReader = { ...known, readRevision: undefined };
    expect(validateMapping(at(sha), noReader)).toContain(
      'mapping 1: source revision cannot be checked (no history reader)',
    );
  });

  test('G-127 the git revision reader checks commits and files in the real history', () => {
    const mapping = JSON.parse(readFileSync(MAPPING_PATH, 'utf8'));
    for (const { source } of mapping.mappings) {
      const found = readGitRevision(source.revision, source.path);
      expect(found.commit).toBe(true);
      expect(found.text.replace(/\s+/g, ' ')).toContain(source.quote);
    }
    expect(readGitRevision('0'.repeat(40), 'docs/gaps.md').commit).toBe(false);
    expect(() => readGitRevision('HEAD', 'docs/gaps.md')).toThrow('not a 40-character commit sha');
    expect(() => readGitRevision('0'.repeat(39) + ';', 'docs/gaps.md')).toThrow('not a 40-character commit sha');
    const head = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
    expect(readGitRevision(head, 'docs/no-such-file.md')).toEqual({ commit: true, text: null });
  });

  test('G-127 the git reader takes only commits in the history of HEAD; a shallow clone fails as unavailable', () => {
    const origin = mkdtempSync(join(tmpdir(), 'g127-origin-'));
    const clone = mkdtempSync(join(tmpdir(), 'g127-clone-'));
    const env = {
      ...process.env,
      GIT_AUTHOR_NAME: 'fixture',
      GIT_AUTHOR_EMAIL: 'fixture@example.invalid',
      GIT_COMMITTER_NAME: 'fixture',
      GIT_COMMITTER_EMAIL: 'fixture@example.invalid',
    };
    const git = (cwd, args) =>
      execFileSync('git', ['-c', 'commit.gpgsign=false', ...args], { cwd, env, encoding: 'utf8' }).trim();
    try {
      git(origin, ['init', '-q']);
      writeFileSync(join(origin, 'a.md'), 'PT-001 to WP-010\n');
      git(origin, ['add', 'a.md']);
      git(origin, ['commit', '-qm', 'one']);
      const first = git(origin, ['rev-parse', 'HEAD']);
      writeFileSync(join(origin, 'a.md'), 'changed\n');
      git(origin, ['commit', '-qam', 'two']);
      // A commit object that exists in the store but is in no history (dangling): not accepted.
      const dangling = git(origin, ['commit-tree', git(origin, ['rev-parse', 'HEAD^{tree}']), '-m', 'dangling']);
      expect(readGitRevision(first, 'a.md', { cwd: origin })).toEqual({ commit: true, text: 'PT-001 to WP-010\n' });
      expect(readGitRevision(dangling, 'a.md', { cwd: origin })).toEqual({ commit: false, shallow: false });
      // A shallow clone cannot prove an older revision: unavailable, never a pass.
      git(clone, ['clone', '-q', '--depth', '1', pathToFileURL(origin).href, '.']);
      expect(readGitRevision(first, 'a.md', { cwd: clone })).toEqual({ commit: false, shallow: true });
    } finally {
      rmSync(origin, { recursive: true, force: true });
      rmSync(clone, { recursive: true, force: true });
    }
  });

  test('WS-T-18-04 mapping coverage is computed from the mapping alone, independent of evidence and completion', () => {
    const tasks = ['PT-001', 'PT-002', 'PT-003'].map((id) => ({ id, title: id, milestone: 'PM-01' }));
    const mapping = doc(
      entry('PT-001', 'WP-010', 'PT-001 to WP-010', approvedBy),
      entry('PT-002', 'WP-011', 'PT-002 to WP-011', approvedBy),
    );
    const base = { tasks, milestones: [], mapping, workspace: { rows: [] }, delivery: { rows: [] } };
    const withEvidence = projectProgress({
      ...base,
      app: { rows: [{ id: 'WP-010', title: 'A', status: 'Done', evidence: 'PR #7 merged' }], ids: [] },
    });
    const withoutLedger = projectProgress({ ...base, app: { rows: [], ids: [] } });
    for (const result of [withEvidence, withoutLedger]) {
      expect(result.metrics.mappingCoverage).toEqual({ numerator: 2, denominator: 3, value: 2 / 3 });
    }
    expect(withEvidence.metrics.verifiedCompletion.numerator).toBe(1);
    expect(withoutLedger.metrics.verifiedCompletion.numerator).toBe(0);
  });
});

const tasks = ['PT-001', 'PT-002', 'PT-003', 'PT-004'].map((id, i) => ({
  id,
  title: id,
  milestone: i < 2 ? 'PM-01' : 'PM-02',
}));
const fourMapping = doc(
  entry('PT-001', 'WP-010', 'PT-001 to WP-010', approvedBy),
  entry('PT-002', 'WP-011', 'PT-002 to WP-011', approvedBy),
  entry('PT-003', 'WP-012', 'PT-003 to WP-012', approvedBy),
);
const project = (rows, extra = {}) =>
  projectProgress({
    tasks,
    milestones: [
      { id: 'PM-01', name: 'One', gates: ['QG-01'] },
      { id: 'PM-02', name: 'Two', gates: [] },
      { id: 'PM-03', name: 'Empty', gates: [] },
    ],
    mapping: fourMapping,
    app: { rows, ids: ['WP-010', 'WP-011', 'WP-012'] },
    workspace: { rows: [] },
    delivery: { rows: [] },
    ...extra,
  });

describe('WS-19 verified progress', () => {
  test('WS-T-19-01 mapping and evidence availability are reported separately', () => {
    const result = project([
      { id: 'WP-010', title: 'A', status: 'In progress', evidence: 'CI run 48259894570 green on 6ad3188' },
      { id: 'WP-011', title: 'B', status: 'In progress', evidence: 'started' },
    ]);
    const byId = Object.fromEntries(result.mappedTasks.map((task) => [task.id, task]));
    expect(byId['PT-001']).toMatchObject({ mapping: 'mapped', evidence: 'sufficient', completion: 'not-complete' });
    expect(byId['PT-002']).toMatchObject({ mapping: 'mapped', evidence: 'insufficient', completion: 'unknown' });
    expect(byId['PT-003']).toMatchObject({ mapping: 'mapped', evidence: 'insufficient', packageStatus: 'Unknown' });
    expect(result.metrics.mappingCoverage).toMatchObject({ numerator: 3, denominator: 4 });
    expect(result.metrics.sufficientEvidence).toMatchObject({ numerator: 1, denominator: 3 });
  });

  test('WS-T-19-02 verified completion is a lower bound over all tasks and never upgrades an unverified Done', () => {
    const result = project([
      { id: 'WP-010', title: 'A', status: 'Done', evidence: 'Merged in PR #12' },
      { id: 'WP-011', title: 'B', status: 'Done', evidence: 'looks finished' },
      { id: 'WP-012', title: 'C', status: 'Partially done', evidence: 'PR #13; G-200 open' },
    ]);
    expect(result.metrics.verifiedCompletion).toEqual({ numerator: 1, denominator: 4, value: 0.25 });
    const records = Object.fromEntries(result.ledgers.app.records.map((record) => [record.id, record]));
    expect(records['WP-011']).toMatchObject({ status: 'Done', verified: false, lane: 'Done unverified' });
    expect(records['WP-010']).toMatchObject({ verified: true, lane: 'Done' });
    expect(result.ledgers.app.counts).toMatchObject({ Done: 1, 'Done unverified': 1, 'Partially done': 1 });
    expect(result.mappedTasks.find((task) => task.id === 'PT-002')).toMatchObject({ completion: 'unknown' });
  });

  test('WS-T-19-03 unknown stays distinct from unmapped and a zero denominator is N/A', () => {
    const result = project([]);
    expect(result.metrics.unmapped).toBe(1);
    expect(result.metrics.mappedUnknown).toBe(3);
    const empty = projectProgress({
      tasks: [],
      milestones: [],
      mapping: doc(),
      app: { rows: [], ids: [] },
      workspace: { rows: [] },
      delivery: { rows: [] },
    });
    expect(empty.metrics.mappingCoverage.value).toBeNull();
    expect(empty.metrics.sufficientEvidence.value).toBeNull();
    expect(empty.metrics.verifiedCompletion.value).toBeNull();
    expect(ratio(0, 0).value).toBeNull();
    expect(ratio(0, 5).value).toBe(0);
    expect(ledgerRecords([{ id: 'WP-001', title: 'X', status: 'Finished', evidence: 'PR #1' }])[0]).toMatchObject({
      status: 'Unknown',
      lane: 'Unknown',
    });
  });

  test('WS-T-19-02 a pending mapping never yields a completion claim, even when its package is verified Done', () => {
    const pending = doc(
      entry('PT-001', 'WP-010', 'PT-001 to WP-010'),
      entry('PT-002', 'WP-011', 'PT-002 to WP-011', approvedBy),
    );
    const result = project(
      [
        { id: 'WP-010', title: 'A', status: 'Done', evidence: 'PR #1' },
        { id: 'WP-011', title: 'B', status: 'In progress', evidence: 'PR #2' },
      ],
      { mapping: pending },
    );
    const byId = Object.fromEntries(result.mappedTasks.map((task) => [task.id, task]));
    expect(byId['PT-001']).toMatchObject({ approval: 'pending', evidence: 'sufficient', completion: 'unknown' });
    expect(byId['PT-002']).toMatchObject({ approval: 'owner-approved', completion: 'not-complete' });
    expect(result.metrics.verifiedCompletion.numerator).toBe(0);
    expect(result.metrics.mappingCoverage.numerator).toBe(2);
  });

  test('WS-T-19-04 a milestone is complete only when every task is verified and its exit gates have evidence', () => {
    const done = [
      { id: 'WP-010', title: 'A', status: 'Done', evidence: 'PR #1' },
      { id: 'WP-011', title: 'B', status: 'Done', evidence: 'PR #2' },
      { id: 'WP-012', title: 'C', status: 'In progress', evidence: 'PR #3' },
    ];
    const withoutGate = Object.fromEntries(project(done).milestones.map((m) => [m.id, m]));
    expect(withoutGate['PM-01']).toMatchObject({ state: 'unknown', exitEvidence: null, gates: ['QG-01'] });
    expect(withoutGate['PM-01'].verified).toEqual({ numerator: 2, denominator: 2, value: 1 });
    expect(withoutGate['PM-02'].state).toBe('incomplete');
    expect(withoutGate['PM-03']).toMatchObject({ state: 'unknown', verified: { value: null } });
    const withGate = project(done, { exitEvidence: { 'PM-01': 'QG-01 passed, run 49000000000' } });
    expect(withGate.milestones[0].state).toBe('complete');
  });

  test('WS-T-PROG-01 unmapped or insufficient evidence is unknown, mapped is not complete, zero denominator is N/A', () => {
    const result = project([{ id: 'WP-010', title: 'A', status: 'Not started', evidence: '—' }]);
    expect(result.metrics.unmapped).toBe(1);
    expect(result.metrics.verifiedCompletion.numerator).toBe(0);
    expect(result.mappedTasks.every((task) => task.completion !== 'verified')).toBe(true);
    expect(result.mappedTasks.find((task) => task.id === 'PT-001')).toMatchObject({ completion: 'unknown' });
    expect(hasReference('—')).toBe(false);
    expect(hasReference('PR #70 — DP-03')).toBe(true);
    expect(hasReference('merged a24acf7')).toBe(true);
    expect(hasReference('CI run 49079101558')).toBe(true);
    expect(hasReference('decaded')).toBe(false);
    expect(result.milestones.find((m) => m.id === 'PM-03').verified.value).toBeNull();
  });
});

describe('WS-19 published progress data', () => {
  let plan;
  beforeAll(() => {
    const out = mkdtempSync(join(tmpdir(), 'ritm-progress-'));
    try {
      execFileSync('node', ['docs/research/dashboard/build-data.mjs', out], { encoding: 'utf8' });
      plan = JSON.parse(readFileSync(join(out, 'plan.json'), 'utf8'));
    } finally {
      rmSync(out, { recursive: true, force: true });
    }
  });

  test('WS-T-19 the projection mirrors every ledger row, its status and evidence text, and only public ledgers', () => {
    const app = parseLedger(readFileSync('docs/backlog.md', 'utf8'), /^WP-\d{3}$/);
    const ws = parseLedger(readFileSync('docs/research/dashboard/workspace/backlog.md', 'utf8'), /^WS-\d{2}$/);
    const dp = parseLedger(readFileSync('docs/research/dashboard/workspace/delivery-backlog.md', 'utf8'), /^DP-\d{2}$/);
    const { ledgers, metrics, mappedTasks } = plan.progress;
    expect(ledgers.app.records).toHaveLength(72);
    expect(ws).toHaveLength(29);
    expect(dp).toHaveLength(8);
    for (const [rows, records] of [
      [app, ledgers.app.records],
      [ws, ledgers.workspace.records],
      [dp, ledgers.delivery.records],
    ]) {
      for (const row of rows) {
        const record = records.find((r) => r.id === row.id);
        expect(record).toMatchObject({ title: row.title, evidence: row.evidence });
        expect(record.status === row.status || record.status === 'Unknown').toBe(true);
      }
    }
    expect(metrics.tasks).toBe(plan.tasks.length);
    expect(metrics.unmapped + mappedTasks.length).toBe(plan.tasks.length);
    // G-127: the four explicit mappings are owner-approved (2026-12-14); G-128: no milestone exit evidence yet.
    expect(metrics.approvedMappings.numerator).toBe(4);
    expect(plan.progress.milestones.every((m) => m.exitEvidence === null && m.state !== 'complete')).toBe(true);
    // The checker's milestone parser and the published dataset agree on every milestone's gates.
    const gates = planMilestoneGates(readFileSync('docs/research/ritm-implementation-plan.md', 'utf8'));
    expect(Object.fromEntries(plan.progress.milestones.map((m) => [m.id, m.gates]))).toEqual(Object.fromEntries(gates));
    // Public assets: no planning-store fields (priority, notes, outcomes, rationale) in the projection.
    expect(JSON.stringify(plan.progress)).not.toMatch(/"(?:priority|note|notes|outcome|rationale)"/);
  });
});
