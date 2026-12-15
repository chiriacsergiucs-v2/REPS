// Local planning edits and the export file of planning/README.md › Dashboard export. Nothing is written anywhere but
// this browser: the owner downloads the export and runs `pnpm plan:apply <file>`.
import type { Planning, TaskStatus } from './data.ts';

export type Edits = {
  /** Question number → answer typed here. */
  answers: Record<string, string>;
  /** Task number → a new milestone or status. */
  tasks: Record<string, { milestone?: string; status?: TaskStatus }>;
  /** Milestone id → a new name or description. */
  milestones: Record<string, { name?: string; description?: string }>;
  /** Tasks to implement next. */
  pick: number[];
};

export const EMPTY_EDITS: Edits = { answers: {}, tasks: {}, milestones: {}, pick: [] };

export type PlanningExport = {
  kind: 'ritm-planning-export';
  version: 1;
  exportedAt: string;
  answers: { question: number; answer: string }[];
  milestones: { id: string; name: string; description: string }[];
  tasks: { task: number; milestone: string; status: TaskStatus }[];
  pick: number[];
};

const byNumber = (a: string, b: string) => Number(a) - Number(b);

/** Only real changes: an answer that differs from the stored one, a task or milestone that differs from the store. */
export function buildExport(edits: Edits, planning: Planning, now: Date = new Date()): PlanningExport {
  const questions = new Map(planning.questions.map((q) => [q.number, q]));
  const tasks = new Map(planning.tasks.map((t) => [t.number, t]));
  const answers = Object.keys(edits.answers)
    .sort(byNumber)
    .flatMap((key) => {
      const q = questions.get(Number(key));
      const answer = (edits.answers[key] ?? '').trim();
      return q && answer && answer !== q.answer.trim() ? [{ question: q.number, answer }] : [];
    });
  const milestones = planning.milestones.flatMap((m) => {
    const e = edits.milestones[m.id];
    if (!e) return [];
    const name = (e.name ?? m.name).trim() || m.name;
    const description = (e.description ?? m.description).trim();
    return name !== m.name || description !== m.description ? [{ id: m.id, name, description }] : [];
  });
  const taskRows = Object.keys(edits.tasks)
    .sort(byNumber)
    .flatMap((key) => {
      const t = tasks.get(Number(key));
      const e = edits.tasks[key];
      if (!t || !e) return [];
      const milestone = e.milestone ?? t.milestone;
      const status = e.status ?? t.status;
      return milestone !== t.milestone || status !== t.status ? [{ task: t.number, milestone, status }] : [];
    });
  const pick = [...new Set(edits.pick)].filter((n) => tasks.has(n)).sort((a, b) => a - b);
  return {
    kind: 'ritm-planning-export',
    version: 1,
    exportedAt: now.toISOString(),
    answers,
    milestones,
    tasks: taskRows,
    pick,
  };
}

/** How many changes an export carries (the header badge and the Export page). */
export function changeCount(x: PlanningExport): number {
  return x.answers.length + x.milestones.length + x.tasks.length + x.pick.length;
}

/** Reads stored edits; anything malformed is dropped, never trusted. */
export function parseEdits(raw: string | null): Edits {
  if (!raw) return EMPTY_EDITS;
  try {
    const v = JSON.parse(raw) as Partial<Edits> | null;
    const obj = (x: unknown) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});
    return {
      answers: obj(v?.answers) as Edits['answers'],
      tasks: obj(v?.tasks) as Edits['tasks'],
      milestones: obj(v?.milestones) as Edits['milestones'],
      pick: Array.isArray(v?.pick) ? v.pick.filter((n): n is number => Number.isInteger(n)) : [],
    };
  } catch {
    return EMPTY_EDITS;
  }
}

export const exportFileName = (x: PlanningExport): string =>
  `ritm-planning-export-${x.exportedAt.slice(0, 19).replace(/[:T]/g, '-')}.json`;
