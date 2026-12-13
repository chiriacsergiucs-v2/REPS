import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { beforeAll, describe, expect, test } from 'vitest';
import { normalizeWorkspace } from '../../docs/research/dashboard/workspace/model/normalize.mjs';

let plan;
let snapshot;
const revision = 'a'.repeat(40);

beforeAll(() => {
  const out = mkdtempSync(join(tmpdir(), 'ritm-workspace-'));
  try {
    execFileSync('node', ['docs/research/dashboard/build-data.mjs', out], { encoding: 'utf8' });
    plan = JSON.parse(readFileSync(join(out, 'plan.json'), 'utf8'));
    snapshot = JSON.parse(readFileSync(join(out, 'workspace.json'), 'utf8'));
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
});

describe('WS-T-01 source normalization', () => {
  test('WS-T-01-01: every source entity is retained exactly once with provenance', () => {
    const collections = [
      plan.entries,
      plan.tasks,
      plan.adrCandidates,
      plan.questions,
      plan.earlyDecisions,
      plan.risks,
      plan.milestones,
      plan.catalogue,
      plan.raw,
    ];
    expect(snapshot.items).toHaveLength(collections.flat().length + 1);
    expect(new Set(snapshot.items.map((item) => item.key)).size).toBe(snapshot.items.length);
    expect(snapshot.revision).toMatch(/^[a-f0-9]{40}$/);
    for (const entity of collections.flat()) {
      const record = snapshot.items.find((item) => item.sourceId === entity.id);
      expect(record?.raw).toEqual(entity);
      expect(record?.provenance.revision).toBe(snapshot.revision);
      expect(record?.provenance.paths.length).toBeGreaterThan(0);
      expect(record?.provenance.fingerprint).toMatch(/^[a-f0-9]{64}$/);
    }
    expect(snapshot.queue).toHaveLength(plan.sheet.order.length);
  });

  test('WS-T-01-02: changing the queue order preserves keys and semantic fingerprints', () => {
    const original = normalizeWorkspace(plan, revision);
    const changed = structuredClone(plan);
    changed.sheet.order.reverse();
    changed.sheet.order.forEach((row, i) => {
      row.order = String(i);
    });
    const after = normalizeWorkspace(changed, revision);
    const identity = (value) => value.queue.map(({ key, fingerprint }) => [key, fingerprint]).sort();
    expect(identity(after)).toEqual(identity(original));
    expect(after.queue.map((row) => row.key)).toEqual(original.queue.map((row) => row.key).reverse());
  });

  test('WS-T-ID-01: changed decision semantics require reconciliation', () => {
    const original = normalizeWorkspace(plan, revision);
    const changed = structuredClone(plan);
    changed.questions[0].options += ' changed';
    const after = normalizeWorkspace(changed, revision);
    const key = 'decision:' + changed.questions[0].id;
    const beforeRow = original.queue.find((row) => row.key === key);
    const afterRow = after.queue.find((row) => row.key === key);
    expect(beforeRow).toBeDefined();
    expect(afterRow?.fingerprint).not.toBe(beforeRow?.fingerprint);
  });

  test('WS-T-01-03: hard, soft and conditional prerequisites are separate', () => {
    const all = snapshot.items.flatMap((item) => item.relationships);
    expect(all.some((edge) => edge.kind === 'hard')).toBe(true);
    expect(all.some((edge) => edge.kind === 'soft')).toBe(true);
    expect(all.some((edge) => edge.kind === 'conditional')).toBe(true);
    for (const row of [...plan.sheet.entries, ...plan.sheet.tasks]) {
      const item = snapshot.items.find((record) => record.sourceId === (row.task ?? row.entry));
      for (const match of row.needsFirst.matchAll(/\b((?:PF|PT|PA|PO|OD|OPEN|OA)-\d+)\*/g)) {
        const edges = item.relationships.filter((edge) => edge.sourceId === match[1]);
        expect(edges.some((edge) => edge.kind === 'conditional')).toBe(true);
        expect(edges.some((edge) => edge.kind === 'hard')).toBe(false);
      }
    }
  });

  test('WS-T-01-03: structured task prerequisites survive even without a sheet reference', () => {
    const changed = structuredClone(plan);
    const task = changed.tasks[0];
    const dependency = changed.tasks[1].id;
    task.depsPt = [dependency];
    task.depsPa = [];
    task.owner = [];
    const row = changed.sheet.tasks.find((item) => item.task === task.id);
    row.needsFirst = '';
    const result = normalizeWorkspace(changed, revision);
    const record = result.items.find((item) => item.sourceId === task.id);
    expect(record.relationships).toContainEqual({
      kind: 'hard',
      sourceId: dependency,
      targetKey: 'task:' + dependency,
      sourcePath: 'docs/research/ritm-implementation-plan.md',
    });
  });

  test('WS-T-01-04: missing fields and verification markers are not promoted to known values', () => {
    const changed = structuredClone(plan);
    changed.entries[0].effort = null;
    changed.entries[0].verify = 3;
    const result = normalizeWorkspace(changed, revision);
    const record = result.items.find((item) => item.sourceId === changed.entries[0].id);
    expect(record.raw.effort).toBeNull();
    expect(record.verificationFlags).toBe(3);
  });

  test('reject invalid verification counts and preserve structured decision references', () => {
    const changed = structuredClone(plan);
    changed.entries[0].verify = -1;
    expect(() => normalizeWorkspace(changed, revision)).toThrow('verification');
    changed.entries[0].verify = 0;
    const question = changed.questions[0];
    const task = changed.tasks[0];
    question.refs.pt = [task.id];
    const result = normalizeWorkspace(changed, revision);
    expect(result.items.find((item) => item.sourceId === question.id).relationships).toContainEqual({
      kind: 'affects',
      sourceId: task.id,
      targetKey: 'task:' + task.id,
      sourcePath: 'docs/research/ritm-implementation-plan.md',
    });
  });

  test('reject duplicate keys, unknown queue targets and ambiguous queue rows', () => {
    const duplicate = structuredClone(plan);
    duplicate.entries.push(duplicate.entries[0]);
    expect(() => normalizeWorkspace(duplicate, revision)).toThrow('duplicate');
    const unknown = structuredClone(plan);
    unknown.sheet.order[0].kind = 'ADR candidate';
    unknown.sheet.order[0].decision = 'PA-999: unknown';
    expect(() => normalizeWorkspace(unknown, revision)).toThrow('queue');
    const ambiguous = structuredClone(plan);
    ambiguous.sheet.order[0].kind = 'unknown';
    expect(() => normalizeWorkspace(ambiguous, revision)).toThrow('queue');
    expect(() => normalizeWorkspace(plan, 'short')).toThrow('revision');
  });
});
