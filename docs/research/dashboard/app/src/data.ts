// Types of the data files written by docs/research/dashboard/build-data.mjs, the loader, and the derived indexes.
// plan.json and research.json carry the competitor research; planning.json the planning store (planning/README.md).
import { getDataset } from './network.ts';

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
/** A feature proposal as the competitor views show it; its planning record is an epic. */
export type Entry = {
  id: string;
  name: string;
  catalogue: string | null;
  basis: string;
  bullets: Record<string, string>;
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
export type Plan = {
  meta: { generatedAt: string; head: string; counts: Record<string, number> };
  chapters: Chapter[];
  apps: CompetitorApp[];
  raw: RawRow[];
  catalogue: Catalogue[];
  implementation: Record<string, Implementation>;
  entries: Entry[];
};
export type Research = { head: string; lines: string[]; headings: { line: number; level: number; text: string }[] };

// The planning store (planning/README.md).
export const TASK_STATUSES = ['todo', 'in progress', 'partly done', 'done', 'dropped'] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];
export const QUESTION_KINDS = ['decision', 'action', 'risk'] as const;
export type QuestionKind = (typeof QUESTION_KINDS)[number];
export type QuestionStatus = 'open' | 'answered';
export const LEGAL_STATUSES = ['open', 'recorded', 'needs review', 'fixed'] as const;
export type LegalStatus = (typeof LEGAL_STATUSES)[number];
export type HistoryEntry = {
  date: string | null;
  goal?: string;
  note?: string;
  step?: { id: string | null; step: string; status: string; evidence: string | null; notes: string | null };
};
export type Acceptance = { ref: string } | { text: string };
export type PlanningMilestone = {
  id: string;
  name: string;
  order: number;
  description: string;
  was: string[];
  sourceFiles: string[];
};
export type Epic = {
  number: number;
  title: string;
  summary: string;
  feature: string | null;
  questions: number[];
  history: HistoryEntry[];
  was: string[];
  sourceFiles: string[];
};
export type PlanningTask = {
  number: number;
  title: string;
  epic: number;
  alsoEpics: number[];
  milestone: string;
  status: TaskStatus;
  needs: { questions: number[]; tasks: number[]; legal: number[]; acceptance: Acceptance[]; tests: string[] };
  evidence: string;
  history: HistoryEntry[];
  was: string[];
  excerpt: string;
  sourceFiles: string[];
};
export type PlanningQuestion = {
  number: number;
  title: string;
  kind: QuestionKind;
  status: QuestionStatus;
  answer: string;
  was: string[];
  excerpt: string;
  sourceFiles: string[];
};
export type LegalItem = {
  number: number;
  title: string;
  status: LegalStatus;
  was: string[];
  excerpt: string;
  sourceFiles: string[];
};
export type WebFlow = { name: string; features: string; routes: string; status: string; tests: string };
/** docs/ui-inventory/web-flows.md (scripts/lib/web-flows.mjs). */
export type WebFlows = { flows: WebFlow[]; missing: string; notReviewed: string };
export type Screen = { id: string; name: string; features: string[]; design: string; code: string };
export type Planning = {
  web: WebFlows;
  meta: { generatedAt: string; head: string };
  milestones: PlanningMilestone[];
  epics: Epic[];
  tasks: PlanningTask[];
  questions: PlanningQuestion[];
  legal: LegalItem[];
  /** planning/legal-findings.json as `pnpm legal:check` wrote it, or null before its first run. */
  legalFindings: unknown;
  /** Task numbers `pnpm plan:ready` lists (ready), those it would list once they are done (next), and the screens. */
  map: { ready: number[]; next: number[]; screens: Screen[] };
};

/** Where an old id (planning `was`) or a planning record lives in the dashboard. */
export type PlanningRef =
  | { kind: 'milestone'; id: string }
  | { kind: 'epic'; number: number }
  | { kind: 'task'; number: number }
  | { kind: 'question'; number: number }
  | { kind: 'legal'; number: number };

export function refPath(ref: PlanningRef): string {
  switch (ref.kind) {
    case 'milestone':
      return `/etapa/${ref.id}`;
    case 'epic':
      return `/epic/${ref.number}`;
    case 'task':
      return `/sarcina/${ref.number}`;
    case 'question':
      return `/intrebare/${ref.number}`;
    case 'legal':
      return `/legal/${ref.number}`;
  }
}

export type Entity =
  { kind: 'entry'; item: Entry } | { kind: 'catalogue'; item: Catalogue } | { kind: 'raw'; item: RawRow };

export type SearchKind = 'milestone' | 'epic' | 'task' | 'question' | 'legal' | 'catalogue' | 'raw';
/** One search result: `ref` is the record's number, a milestone id or a research id. */
export type SearchHit = { path: string; kind: SearchKind; ref: string; label: string; text: string };
/** The words a record's plain name is searched by, in both languages ("task 44", "sarcina 44"). */
const KIND_WORDS: Record<SearchKind, string> = {
  milestone: 'milestone etapa etapă',
  epic: 'epic epicul',
  task: 'task sarcina sarcină',
  question: 'question întrebarea intrebarea',
  legal: 'legal',
  catalogue: '',
  raw: '',
};

export type PlanningIndex = {
  milestone: Map<string, PlanningMilestone>;
  epic: Map<number, Epic>;
  task: Map<number, PlanningTask>;
  question: Map<number, PlanningQuestion>;
  legal: Map<number, LegalItem>;
  /** Old id (WP-044, PF-001, OD-1 …) to its record. */
  was: Map<string, PlanningRef>;
  tasksOfMilestone: Map<string, PlanningTask[]>;
  tasksOfEpic: Map<number, PlanningTask[]>;
  /** Tasks that list the epic in alsoEpics. */
  alsoOfEpic: Map<number, PlanningTask[]>;
  tasksNeedingQuestion: Map<number, PlanningTask[]>;
  epicsAskingQuestion: Map<number, Epic[]>;
  tasksTouchingLegal: Map<number, PlanningTask[]>;
  tasksNeedingTask: Map<number, PlanningTask[]>;
};

/** The plan plus the indexes every view joins on. */
export type Data = {
  plan: Plan;
  planning: Planning;
  p: PlanningIndex;
  byId: Map<string, Entity>;
  entry: Map<string, Entry>;
  catalogue: Map<string, Catalogue>;
  rawToCat: Map<string, string[]>;
  catToEntries: Map<string, string[]>;
  search: SearchHit[];
  /** True for an id a link can open: a research record or an old planning id. */
  known: (id: string) => boolean;
};

function push<K, V>(m: Map<K, V[]>, k: K, v: V): void {
  const list = m.get(k);
  if (list) list.push(v);
  else m.set(k, [v]);
}

export function indexPlanning(planning: Planning): PlanningIndex {
  const was = new Map<string, PlanningRef>();
  for (const m of planning.milestones) for (const w of m.was) was.set(w, { kind: 'milestone', id: m.id });
  for (const e of planning.epics) for (const w of e.was) was.set(w, { kind: 'epic', number: e.number });
  for (const t of planning.tasks) for (const w of t.was) was.set(w, { kind: 'task', number: t.number });
  for (const q of planning.questions) for (const w of q.was) was.set(w, { kind: 'question', number: q.number });
  for (const l of planning.legal) for (const w of l.was) was.set(w, { kind: 'legal', number: l.number });
  const tasksOfMilestone = new Map<string, PlanningTask[]>(planning.milestones.map((m) => [m.id, []]));
  const tasksOfEpic = new Map<number, PlanningTask[]>();
  const alsoOfEpic = new Map<number, PlanningTask[]>();
  const tasksNeedingQuestion = new Map<number, PlanningTask[]>();
  const tasksTouchingLegal = new Map<number, PlanningTask[]>();
  const tasksNeedingTask = new Map<number, PlanningTask[]>();
  for (const t of planning.tasks) {
    push(tasksOfMilestone, t.milestone, t);
    push(tasksOfEpic, t.epic, t);
    for (const e of t.alsoEpics) push(alsoOfEpic, e, t);
    for (const q of t.needs.questions) push(tasksNeedingQuestion, q, t);
    for (const l of t.needs.legal) push(tasksTouchingLegal, l, t);
    for (const n of t.needs.tasks) push(tasksNeedingTask, n, t);
  }
  const epicsAskingQuestion = new Map<number, Epic[]>();
  for (const e of planning.epics) for (const q of e.questions) push(epicsAskingQuestion, q, e);
  return {
    milestone: new Map(planning.milestones.map((m) => [m.id, m])),
    epic: new Map(planning.epics.map((e) => [e.number, e])),
    task: new Map(planning.tasks.map((t) => [t.number, t])),
    question: new Map(planning.questions.map((q) => [q.number, q])),
    legal: new Map(planning.legal.map((l) => [l.number, l])),
    was,
    tasksOfMilestone,
    tasksOfEpic,
    alsoOfEpic,
    tasksNeedingQuestion,
    epicsAskingQuestion,
    tasksTouchingLegal,
    tasksNeedingTask,
  };
}

/** The milestones whose tasks need a question, directly or through the epic that asks it. */
export function questionMilestones(p: PlanningIndex, question: number): Set<string> {
  const out = new Set<string>();
  for (const t of p.tasksNeedingQuestion.get(question) ?? []) out.add(t.milestone);
  for (const e of p.epicsAskingQuestion.get(question) ?? [])
    for (const t of p.tasksOfEpic.get(e.number) ?? []) out.add(t.milestone);
  return out;
}

/** Questions a set of tasks needs (their own and their epics'), in number order. */
export function questionsOfTasks(p: PlanningIndex, tasks: PlanningTask[]): PlanningQuestion[] {
  const numbers = new Set<number>();
  for (const t of tasks) {
    for (const q of t.needs.questions) numbers.add(q);
    for (const q of p.epic.get(t.epic)?.questions ?? []) numbers.add(q);
  }
  return [...numbers]
    .sort((a, b) => a - b)
    .map((n) => p.question.get(n))
    .filter((q): q is PlanningQuestion => q !== undefined);
}

/** Legal items a set of tasks touches, in number order. */
export function legalOfTasks(p: PlanningIndex, tasks: PlanningTask[]): LegalItem[] {
  const numbers = new Set<number>(tasks.flatMap((t) => t.needs.legal));
  return [...numbers]
    .sort((a, b) => a - b)
    .map((n) => p.legal.get(n))
    .filter((l): l is LegalItem => l !== undefined);
}

/** A legal item that still asks for attention: a warning, never a blocker. */
export const isLegalWarning = (l: LegalItem): boolean => l.status === 'open' || l.status === 'needs review';

export function countByStatus(tasks: PlanningTask[]): Record<TaskStatus, number> {
  const out = Object.fromEntries(TASK_STATUSES.map((s) => [s, 0])) as Record<TaskStatus, number>;
  for (const t of tasks) out[t.status] += 1;
  return out;
}

export function index(plan: Plan, planning: Planning): Data {
  const byId = new Map<string, Entity>();
  const search: SearchHit[] = [];
  const hit = (path: string, kind: SearchKind, ref: string | number, label: string, extra = '') =>
    search.push({
      path,
      kind,
      ref: String(ref),
      label,
      text: `${KIND_WORDS[kind]} ${ref} ${label} ${extra}`.toLowerCase(),
    });
  const p = indexPlanning(planning);
  for (const m of planning.milestones) hit(`/etapa/${m.id}`, 'milestone', m.name, m.description);
  for (const e of planning.epics) hit(`/epic/${e.number}`, 'epic', e.number, e.title, e.was.join(' '));
  for (const t of planning.tasks) hit(`/sarcina/${t.number}`, 'task', t.number, t.title, t.was.join(' '));
  for (const q of planning.questions) hit(`/intrebare/${q.number}`, 'question', q.number, q.title, q.was.join(' '));
  for (const l of planning.legal) hit(`/legal/${l.number}`, 'legal', l.number, l.title, l.was.join(' '));
  for (const item of plan.entries) byId.set(item.id, { kind: 'entry', item });
  for (const item of plan.catalogue) {
    byId.set(item.id, { kind: 'catalogue', item });
    hit(`/${item.id}`, 'catalogue', item.id, item.name);
  }
  for (const item of plan.raw) {
    byId.set(item.id, { kind: 'raw', item });
    hit(`/${item.id}`, 'raw', item.id, item.feature);
  }
  const rawToCat = new Map<string, string[]>();
  for (const c of plan.catalogue) for (const r of c.rawIds) push(rawToCat, r, c.id);
  const catToEntries = new Map<string, string[]>();
  for (const e of plan.entries) if (e.catalogue) push(catToEntries, e.catalogue, e.id);
  return {
    plan,
    planning,
    p,
    byId,
    entry: new Map(plan.entries.map((e) => [e.id, e])),
    catalogue: new Map(plan.catalogue.map((c) => [c.id, c])),
    rawToCat,
    catToEntries,
    search,
    known: (id) => byId.has(id) || p.was.has(id),
  };
}

export async function loadPlan(): Promise<Plan> {
  return (await getDataset('plan.json')) as Plan;
}

export async function loadPlanning(): Promise<Planning> {
  return (await getDataset('planning.json')) as Planning;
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
