// The plan dashboard's data exporter (docs/research/dashboard/build-data.mjs): plan.json reproduces the competitor
// counts and invariants of docs/research/chain-of-thought-guide.md section 4; planning.json carries every record of the
// planning store (planning/README.md) with the fields the planning views need, and no source quotes.
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { beforeAll, describe, expect, test } from 'vitest';

type Plan = {
  meta: { counts: Record<string, number> };
  raw: { id: string; tags: string; line: number | null }[];
  catalogue: { id: string; rawIds: string[] }[];
  entries: { id: string; name: string; catalogue: string | null }[];
  apps: { short: string; identity: { app: string } | null; pricing: { tier: string }[] }[];
};
type Planning = {
  milestones: { id: string; name: string; order: number }[];
  epics: { number: number; questions: number[]; history: unknown[] }[];
  tasks: {
    number: number;
    epic: number;
    milestone: string;
    status: string;
    needs: Record<'questions' | 'tasks' | 'legal' | 'acceptance' | 'tests', unknown[]>;
    evidence: string;
    history: { date: string | null; step?: { step: string }; note?: string }[];
    was: string[];
    excerpt: string;
    sourceFiles: string[];
  }[];
  questions: { number: number; status: string; kind: string; answer: string; was: string[] }[];
  legal: { number: number; status: string }[];
  legalFindings: unknown;
};

type Store<K extends string> = Record<K, Record<string, unknown>[]>;
const store = <K extends string>(name: K): Store<K> =>
  JSON.parse(readFileSync(`planning/${name}.json`, 'utf8')) as Store<K>;

const build = (out: string, cwdPlanning?: string) => {
  execFileSync('node', ['docs/research/dashboard/build-data.mjs', out], {
    encoding: 'utf8',
    stdio: 'pipe',
    env: { ...process.env, ...(cwdPlanning ? { RITM_PLANNING_DIR: cwdPlanning } : {}) },
  });
};

let plan: Plan;
let planning: Planning;
let raw: number;
beforeAll(() => {
  const out = mkdtempSync(join(tmpdir(), 'ritm-plan-data-'));
  build(out);
  plan = JSON.parse(readFileSync(join(out, 'plan.json'), 'utf8')) as Plan;
  const text = readFileSync(join(out, 'planning.json'), 'utf8');
  raw = text.length;
  planning = JSON.parse(text) as Planning;
}, 60_000);

describe('plan dashboard data: competitor research (plan.json)', () => {
  test('P: the counts of the chain-of-thought guide section 4', () => {
    expect(plan.meta.counts).toMatchObject({ apps: 7, raw: 318, catalogue: 96, entries: 143 });
  });

  test('P: every raw row sits in exactly one catalogue feature and cites a line', () => {
    const owners = new Map<string, number>();
    for (const c of plan.catalogue) for (const r of c.rawIds) owners.set(r, (owners.get(r) ?? 0) + 1);
    expect(plan.raw.filter((r) => owners.get(r.id) !== 1).map((r) => r.id)).toEqual([]);
    expect(plan.raw.filter((r) => r.line === null)).toEqual([]);
  });

  test('P: escaped pipes inside a cell are kept as text, never cut (review finding)', () => {
    expect(plan.raw.filter((r) => r.tags.endsWith('\\'))).toEqual([]);
    expect(plan.raw.some((r) => r.tags.includes('|'))).toBe(true);
  });

  test('P: apps join their identity and pricing rows by name', () => {
    expect(plan.apps.filter((a) => !a.identity?.app.toLowerCase().startsWith(a.short.toLowerCase()))).toEqual([]);
    expect(
      plan.apps.filter((a) => a.pricing.some((p) => !p.tier.toLowerCase().startsWith(a.short.toLowerCase()))),
    ).toEqual([]);
  });

  test('P: every proposal the catalogue links to is a planning epic (old links still open a record)', () => {
    const epicWas = new Set(store('epics').epics.flatMap((e) => e.was as string[]));
    expect(plan.entries.filter((e) => !epicWas.has(e.id)).map((e) => e.id)).toEqual([]);
  });
});

describe('plan dashboard data: planning store (planning.json)', () => {
  test('P: every record of the store is published, in the same numbers and order', () => {
    expect(planning.milestones.map((m) => m.id)).toEqual(['mvp', 'pilot', 'v1', 'v2']);
    expect(planning.epics.map((e) => e.number)).toEqual(store('epics').epics.map((e) => e.number));
    expect(planning.tasks.map((t) => t.number)).toEqual(store('tasks').tasks.map((t) => t.number));
    expect(planning.questions.map((q) => q.number)).toEqual(store('questions').questions.map((q) => q.number));
    expect(planning.legal.map((l) => l.number)).toEqual(store('legal').legal.map((l) => l.number));
  });

  test('P: tasks keep status, milestone, needs, evidence, history and old ids as the store has them', () => {
    const source = new Map(store('tasks').tasks.map((t) => [t.number as number, t]));
    for (const t of planning.tasks) {
      const s = source.get(t.number);
      expect({ status: t.status, milestone: t.milestone, epic: t.epic, was: t.was, evidence: t.evidence }).toEqual({
        status: s?.status,
        milestone: s?.milestone,
        epic: s?.epic,
        was: s?.was,
        evidence: s?.evidence,
      });
      expect(t.needs).toEqual(s?.needs);
      expect(t.history).toHaveLength((s?.history as unknown[]).length);
    }
    const files = new Map(
      store('tasks').tasks.map((t) => [t.number, [...new Set((t.sources as { file: string }[]).map((x) => x.file))]]),
    );
    expect(planning.tasks.filter((t) => JSON.stringify(t.sourceFiles) !== JSON.stringify(files.get(t.number)))).toEqual(
      [],
    );
  });

  test('P: questions keep kind, status and answer; answered questions have an answer', () => {
    const source = new Map(store('questions').questions.map((q) => [q.number as number, q]));
    for (const q of planning.questions) {
      const s = source.get(q.number);
      expect([q.kind, q.status, q.answer]).toEqual([s?.kind, s?.status, s?.answer ?? '']);
    }
    expect(planning.questions.filter((q) => q.status === 'answered' && !q.answer)).toEqual([]);
  });

  test('N: source quotes stay in the store; excerpts are short', () => {
    expect(raw).toBeLessThan(1_500_000);
    for (const kind of ['milestones', 'epics', 'tasks', 'questions', 'legal'] as const)
      expect((planning[kind] as object[]).every((r) => !('sources' in r))).toBe(true);
    expect(planning.tasks.filter((t) => t.excerpt.length > 400)).toEqual([]);
  });

  test('P: legal findings are null until `pnpm legal:check` writes planning/legal-findings.json', () => {
    const path = 'planning/legal-findings.json';
    expect(planning.legalFindings).toEqual(existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : null);
  });
});

describe('plan dashboard data: the planning folder is read and checked', () => {
  test('P: legal-findings.json is published as written; N: a task naming an unknown epic fails the build', () => {
    const dir = mkdtempSync(join(tmpdir(), 'ritm-planning-'));
    cpSync('planning', dir, { recursive: true });
    const findings = {
      ranOn: '2026-12-15',
      findings: [{ probe: 'p', legal: 1, title: 'A finding', detail: 'why', task: 700 }],
    };
    writeFileSync(join(dir, 'legal-findings.json'), JSON.stringify(findings));
    const out = mkdtempSync(join(tmpdir(), 'ritm-plan-data-'));
    build(out, dir);
    expect((JSON.parse(readFileSync(join(out, 'planning.json'), 'utf8')) as Planning).legalFindings).toEqual(findings);
    const tasks = JSON.parse(readFileSync(join(dir, 'tasks.json'), 'utf8')) as { tasks: { epic: number }[] };
    const [first] = tasks.tasks;
    if (first) first.epic = 999_999;
    writeFileSync(join(dir, 'tasks.json'), JSON.stringify(tasks));
    expect(() => build(out, dir)).toThrow(/unknown epic 999999/);
  }, 60_000);
});
