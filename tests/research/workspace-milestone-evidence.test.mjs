// G-128 (WS-19): the milestone exit-evidence file — validated against the plan's milestones and their listed gates;
// only owner-approved entries reach the progress projection.
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { checkMilestoneEvidence } from '../../scripts/check-workspace-traceability.mjs';
import {
  MILESTONE_EVIDENCE_PATH,
  exitEvidenceFrom,
  planMilestoneGates,
  validateMilestoneEvidence,
} from '../../docs/research/dashboard/workspace/model/milestone-evidence.mjs';
import { projectProgress } from '../../docs/research/dashboard/workspace/model/progress.mjs';

const milestones = new Map([
  ['PM-01', ['QG-01', 'QG-02']],
  ['PM-02', []],
]);
const approved = { state: 'owner-approved', date: '2026-12-14' };
const entry = (extra = {}) => ({
  milestone: 'PM-01',
  exit: 'PR #80 merged, run 49000000001',
  gates: { 'QG-01': 'run 49000000002', 'QG-02': 'PR #81' },
  recordedBy: 'test fixture',
  approval: approved,
  ...extra,
});
const doc = (...entries) => ({ schemaVersion: 1, revision: 1, milestones: entries });

describe('G-128 milestone exit evidence', () => {
  test('WS-T-19-04 the repository file is valid, empty today, and the workspace check runs it', () => {
    const file = JSON.parse(readFileSync(MILESTONE_EVIDENCE_PATH, 'utf8'));
    expect(file.milestones).toEqual([]);
    expect(checkMilestoneEvidence()).toEqual([]);
  });

  test('WS-T-19-04 the plan parser lists PM-01 to PM-10 with their quality gates', () => {
    const gates = planMilestoneGates(readFileSync('docs/research/reps-implementation-plan.md', 'utf8'));
    expect([...gates.keys()]).toEqual(Array.from({ length: 10 }, (_, i) => `PM-${String(i + 1).padStart(2, '0')}`));
    for (const listed of gates.values()) expect(listed.length).toBeGreaterThan(0);
    expect(gates.get('PM-01')).toContain('QG-13');
  });

  test('WS-T-19-04 an entry needs a known milestone, a reference for its exit and for exactly its listed gates', () => {
    expect(validateMilestoneEvidence(doc(entry()), { milestones })).toEqual([]);
    expect(validateMilestoneEvidence(doc(entry({ milestone: 'PM-99' })), { milestones })).toContain(
      'milestone evidence 1: unknown milestone PM-99',
    );
    expect(validateMilestoneEvidence(doc(entry(), entry()), { milestones })).toContain(
      'milestone evidence 2: duplicate milestone PM-01',
    );
    expect(validateMilestoneEvidence(doc(entry({ exit: 'looks fine' })), { milestones })).toContain(
      'milestone evidence 1: exit evidence without a verifiable reference',
    );
    expect(validateMilestoneEvidence(doc(entry({ gates: { 'QG-01': 'run 49000000002' } })), { milestones })).toContain(
      'milestone evidence 1: gates must be exactly QG-01, QG-02',
    );
    expect(
      validateMilestoneEvidence(doc(entry({ gates: { 'QG-01': 'run 49000000002', 'QG-02': 'passed' } })), {
        milestones,
      }),
    ).toContain('milestone evidence 1: QG-02 evidence without a verifiable reference');
    expect(validateMilestoneEvidence(doc(entry({ approval: { state: 'owner-approved' } })), { milestones })).toContain(
      'milestone evidence 1: invalid approval',
    );
    expect(validateMilestoneEvidence(doc({ ...entry(), extra: 1 }), { milestones })).toContain(
      'milestone evidence 1: invalid entry',
    );
    expect(validateMilestoneEvidence({ schemaVersion: 2, revision: 1, milestones: [] }, { milestones })).toEqual([
      'milestone evidence: invalid schema',
    ]);
  });

  test('WS-T-19-04 only owner-approved entries become exit evidence, and only then can a milestone be complete', () => {
    const pending = entry({ approval: { state: 'pending' } });
    expect(exitEvidenceFrom(doc(pending))).toEqual({});
    const evidence = exitEvidenceFrom(doc(entry()));
    expect(evidence['PM-01']).toBe('Exit: PR #80 merged, run 49000000001; QG-01: run 49000000002; QG-02: PR #81');
    const input = {
      tasks: [{ id: 'PT-001', title: 'T', milestone: 'PM-01' }],
      milestones: [{ id: 'PM-01', name: 'One', gates: ['QG-01', 'QG-02'] }],
      mapping: {
        schemaVersion: 1,
        revision: 1,
        mappings: [{ task: 'PT-001', package: 'WP-010', approval: approved, source: {} }],
      },
      app: { rows: [{ id: 'WP-010', title: 'A', status: 'Done', evidence: 'PR #1' }], ids: ['WP-010'] },
      workspace: { rows: [] },
      delivery: { rows: [] },
    };
    expect(projectProgress({ ...input, exitEvidence: exitEvidenceFrom(doc(pending)) }).milestones[0].state).toBe(
      'unknown',
    );
    expect(projectProgress({ ...input, exitEvidence: evidence }).milestones[0].state).toBe('complete');
  });
});
