// Types of the data files written by docs/research/dashboard/build-data.mjs, the loader, and the derived indexes.
import { getDataset } from './network.ts';
import type { RepositoryReadiness } from './workspaceList.ts';

export type Chapter = { n: number; name: string; line: number; end: number };
export type RawRow = {
  id: string;
  app: string;
  section: string;
  feature: string;
  tier: string;
  tags: string;
  source: string;
  line: number | null;
};
export type Catalogue = {
  id: string;
  name: string;
  names: string;
  apps: string;
  rawIds: string[];
  tags: string;
  area: string;
};
export type ImplRow = {
  app: string;
  raw: string[];
  behaviour: string;
  tier: string;
  platform: string;
  limits: string;
  firstSeen: string;
  source: string;
};
export type Implementation = { rows: ImplRow[]; usersSay: string };
export type ScopeClass = 'selected' | 'mixed' | 'nearest selected' | 'not selected' | 'not in register';
export type NeedsAdr = 'creates' | 'cites' | 'no';
export type Entry = {
  id: string;
  name: string;
  catalogueCell: string;
  catalogue: string | null;
  apps: string;
  domain: string;
  registerStatus: string;
  registerIds: string[];
  scope: string;
  scopeClass: ScopeClass;
  basis: string;
  implemented: string;
  bullets: Record<string, string>;
  effort: number | null;
  needsAdr: NeedsAdr;
  verify: number;
  layer: number | null;
  hard: string[];
  neededBy: string[];
  soft: string[];
  reasons: string;
  milestone: string | null;
  tasks: string[];
};
export type EarlyDecision = { id: string; title: string; text: string; entries: string[] };
export type AdrCandidate = {
  id: string;
  question: string;
  options: string;
  evidence: string;
  entries: string[];
  earliest: string;
  milestone: string;
  owner: string;
  relation: string;
};
export type Milestone = {
  id: string;
  name: string;
  summary: string[];
  entries: { id: string; name: string; effort: number | null; scope: string }[];
  entryIds: string[];
  effort: number;
  sections: Record<string, string>;
  gates: string[];
  tests: string[];
};
export type Task = {
  id: string;
  title: string;
  entry: string | null;
  milestone: string | null;
  fields: Record<string, string>;
  effort: number | null;
  story: string;
  depsPt: string[];
  depsPa: string[];
  owner: string[];
  tests: string[];
  po: string[];
  verify: number;
};
export type Risk = {
  id: string;
  risk: string;
  cause: string;
  effect: string;
  likelihood: string;
  mitigation: string;
  owner: string;
  existing: string;
};
export type Question = {
  id: string;
  question: string;
  why: string;
  options: string;
  owner: string;
  existing: string;
  neededBy: string;
  refs: { pf: string[]; pa: string[]; pt: string[]; pm: string[] };
};
export type OrderRow = {
  order: string;
  decision: string;
  kind: string;
  neededBy: string;
  entries: string;
  source: string;
};
export type SheetEntry = {
  entry: string;
  name: string;
  milestone: string;
  effort: string;
  scope: string;
  needsFirst: string;
  unblocks: string;
  decision: string;
};
export type SheetTask = {
  task: string;
  title: string;
  entry: string;
  milestone: string;
  effort: string;
  needsFirst: string;
  unblocks: string;
  decision: string;
};
export type MatrixA = Record<
  'entry' | 'name' | 'catalogue' | 'source' | 'milestone' | 'tasks' | 'pa' | 'tests' | 'gates' | 'missing',
  string
>;
export type MatrixB = Record<
  'task' | 'title' | 'milestone' | 'entry' | 'catalogue' | 'story' | 'pa' | 'tests' | 'gates' | 'missing',
  string
>;
export type Check = { check: string; result: string; detail: string };
export type Step = {
  id: string;
  phase: string;
  step: string;
  output: string | null;
  status: string;
  commit: string | null;
  date: string | null;
  notes: string | null;
};
export type AppIdentity = Record<
  'app' | 'publisher' | 'appStore' | 'googlePlay' | 'web' | 'platforms' | 'regions',
  string
>;
export type Pricing = Record<'tier' | 'price' | 'period' | 'includes' | 'trial' | 'source', string>;
export type CompetitorApp = {
  id: string;
  name: string;
  short: string;
  chapter: number;
  line: number;
  end: number;
  identityLine: string;
  identity: AppIdentity | null;
  pricing: Pricing[];
  sections: { line: number; text: string }[];
  rawCount: number;
  catalogueIds: string[];
  areas: Record<string, number>;
};
export type DeliveryEvidence = {
  id: string;
  title: string;
  date: string;
  revision: string;
  screens: {
    id: string;
    path: string;
    width: number;
    height: number;
    description: { ro: string; en: string };
  }[];
};
export type Lane =
  'Not started' | 'In progress' | 'Partially done' | 'Blocked' | 'Done' | 'Done unverified' | 'Unknown';
export type Ratio = { numerator: number; denominator: number; value: number | null };
export type LedgerRecord = {
  id: string;
  title: string;
  status: string;
  evidence: string;
  verified: boolean | null;
  lane: Lane;
};
export type LedgerProjection = { records: LedgerRecord[]; counts: Record<Lane, number> };
export type MappedTask = {
  id: string;
  title: string;
  milestone: string | null;
  mapping: 'mapped';
  package: string;
  approval: 'pending' | 'owner-approved';
  source: { path: string; revision: string; quote: string };
  evidence: 'sufficient' | 'insufficient';
  completion: 'verified' | 'not-complete' | 'unknown';
  packageStatus: Lane;
};
/** WS-19: the read-only verified-progress projection written by build-data.mjs from the repository ledgers. */
export type Progress = {
  mappingRevision: number;
  metrics: {
    tasks: number;
    mappingCoverage: Ratio;
    approvedMappings: Ratio;
    sufficientEvidence: Ratio;
    verifiedCompletion: Ratio;
    unmapped: number;
    mappedUnknown: number;
    notComplete: number;
  };
  mappedTasks: MappedTask[];
  milestones: {
    id: string;
    name: string;
    gates: string[];
    exitEvidence: string | null;
    tasks: number;
    verified: Ratio;
    state: 'complete' | 'incomplete' | 'unknown';
  }[];
  ledgers: Record<'app' | 'workspace' | 'delivery', LedgerProjection>;
};
export type Plan = {
  meta: {
    generatedAt: string;
    head: string;
    verify: Record<'research' | 'proposals' | 'plan' | 'traceability', number>;
    counts: Record<string, number>;
  };
  chapters: Chapter[];
  apps: CompetitorApp[];
  raw: RawRow[];
  catalogue: Catalogue[];
  implementation: Record<string, Implementation>;
  entries: Entry[];
  earlyDecisions: EarlyDecision[];
  adrCandidates: AdrCandidate[];
  milestones: Milestone[];
  tasks: Task[];
  risks: Risk[];
  questions: Question[];
  matrixA: MatrixA[];
  matrixB: MatrixB[];
  sheet: { order: OrderRow[]; entries: SheetEntry[]; tasks: SheetTask[] };
  checks: { plan: Check[]; final: Check[] };
  steps: Step[];
  deliveryEvidence?: DeliveryEvidence[];
  progress?: Progress;
  /** WS-17 / G-132: readiness evidence that repository files state at the snapshot revision (build-data.mjs). */
  readiness?: RepositoryReadiness;
};
export type Research = { head: string; lines: string[]; headings: { line: number; level: number; text: string }[] };

export type Entity =
  | { kind: 'entry'; item: Entry }
  | { kind: 'task'; item: Task }
  | { kind: 'catalogue'; item: Catalogue }
  | { kind: 'milestone'; item: Milestone }
  | { kind: 'adr'; item: AdrCandidate }
  | { kind: 'question'; item: Question }
  | { kind: 'risk'; item: Risk }
  | { kind: 'early'; item: EarlyDecision }
  | { kind: 'raw'; item: RawRow };

export type SearchHit = { id: string; label: string; kind: Entity['kind']; text: string };

/** The plan plus the indexes every view joins on. */
export type Data = {
  plan: Plan;
  byId: Map<string, Entity>;
  entry: Map<string, Entry>;
  task: Map<string, Task>;
  milestone: Map<string, Milestone>;
  catalogue: Map<string, Catalogue>;
  rawToCat: Map<string, string[]>;
  catToEntries: Map<string, string[]>;
  tasksOf: Map<string, Task[]>;
  sheetEntry: Map<string, SheetEntry>;
  sheetTask: Map<string, SheetTask>;
  matrixA: Map<string, MatrixA>;
  matrixB: Map<string, MatrixB>;
  search: SearchHit[];
};

const push = (m: Map<string, string[]>, k: string, v: string) => {
  const list = m.get(k);
  if (list) list.push(v);
  else m.set(k, [v]);
};

export function index(plan: Plan): Data {
  const byId = new Map<string, Entity>();
  const search: SearchHit[] = [];
  const put = (entity: Entity, label: string) => {
    byId.set(entity.item.id, entity);
    search.push({ id: entity.item.id, label, kind: entity.kind, text: `${entity.item.id} ${label}`.toLowerCase() });
  };
  for (const item of plan.entries) put({ kind: 'entry', item }, item.name);
  for (const item of plan.tasks) put({ kind: 'task', item }, item.title);
  for (const item of plan.catalogue) put({ kind: 'catalogue', item }, item.name);
  for (const item of plan.milestones) put({ kind: 'milestone', item }, item.name);
  for (const item of plan.adrCandidates) put({ kind: 'adr', item }, item.question);
  for (const item of plan.questions) put({ kind: 'question', item }, item.question);
  for (const item of plan.risks) put({ kind: 'risk', item }, item.risk);
  for (const item of plan.earlyDecisions) put({ kind: 'early', item }, item.title);
  for (const item of plan.raw) put({ kind: 'raw', item }, item.feature);
  const rawToCat = new Map<string, string[]>();
  for (const c of plan.catalogue) for (const r of c.rawIds) push(rawToCat, r, c.id);
  const catToEntries = new Map<string, string[]>();
  for (const e of plan.entries) if (e.catalogue) push(catToEntries, e.catalogue, e.id);
  const tasksOf = new Map<string, Task[]>();
  for (const m of plan.milestones) tasksOf.set(m.id, []);
  for (const t of plan.tasks) {
    if (t.milestone) tasksOf.get(t.milestone)?.push(t);
  }
  return {
    plan,
    byId,
    entry: new Map(plan.entries.map((e) => [e.id, e])),
    task: new Map(plan.tasks.map((t) => [t.id, t])),
    milestone: new Map(plan.milestones.map((m) => [m.id, m])),
    catalogue: new Map(plan.catalogue.map((c) => [c.id, c])),
    rawToCat,
    catToEntries,
    tasksOf,
    sheetEntry: new Map(plan.sheet.entries.map((s) => [s.entry, s])),
    sheetTask: new Map(plan.sheet.tasks.map((s) => [s.task, s])),
    matrixA: new Map(plan.matrixA.map((r) => [r.entry, r])),
    matrixB: new Map(plan.matrixB.map((r) => [r.task, r])),
    search,
  };
}

export function loadSourceSnapshot(): Promise<unknown> {
  return getDataset('workspace.json');
}

export async function loadPlan(): Promise<Plan> {
  return (await getDataset('plan.json')) as Plan;
}

let researchPromise: Promise<Research> | null = null;
/** The research document is 450 KB and only the source views need it, so it loads on first use. */
export function loadResearch(): Promise<Research> {
  researchPromise ??= getDataset('research.json')
    .then((value) => value as Research)
    .catch((e: unknown) => {
      researchPromise = null;
      throw e;
    });
  return researchPromise;
}

/** Effort band of a 1 to 100 score: a presentation of the relative score, never hours. */
export function band(effort: number | null): 'S' | 'M' | 'L' | 'XL' | '–' {
  if (effort === null) return '–';
  return effort <= 25 ? 'S' : effort <= 50 ? 'M' : effort <= 75 ? 'L' : 'XL';
}

/** Owner decisions a sheet row waits for: ADR candidates, open questions and existing owner items. */
export function needsFirst(s: string): string[] {
  return s.match(/\b(?:PA|PO|OD|OPEN|OA)-\d+\b/g) ?? [];
}
