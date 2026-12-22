// The feature map's rules: which column a feature sits in, what it needs and unlocks, and the request text for picks.
// The ready and next task lists come from build-data.mjs, which asks `pnpm plan:ready` (one rule, D-515).
import type { Epic, Planning, PlanningIndex, PlanningTask, Screen } from './data.ts';

export const COLUMNS = ['done', 'ready', 'next', 'later'] as const;
export type Column = (typeof COLUMNS)[number];
export type Feature = { epic: Epic; tasks: PlanningTask[]; open: PlanningTask[]; column: Column };

export const isOpen = (t: PlanningTask): boolean => t.status !== 'done' && t.status !== 'dropped';

export function taskColumn(planning: Planning, t: PlanningTask): Column {
  if (!isOpen(t)) return 'done';
  if (planning.map.ready.includes(t.number)) return 'ready';
  return planning.map.next.includes(t.number) ? 'next' : 'later';
}

/** One box per epic with tasks in the milestone; `''` means all milestones and keeps epics without tasks. */
export function features(planning: Planning, p: PlanningIndex, milestone: string): Feature[] {
  return planning.epics.flatMap((epic) => {
    const tasks = (p.tasksOfEpic.get(epic.number) ?? []).filter((t) => !milestone || t.milestone === milestone);
    if (milestone && !tasks.length) return [];
    const open = tasks.filter(isOpen);
    const best = Math.min(...open.map((t) => COLUMNS.indexOf(taskColumn(planning, t))));
    // No tasks at all: nothing is done, so it sits in Later. No open task: Done.
    const column: Column = !tasks.length ? 'later' : !open.length ? 'done' : (COLUMNS[best] ?? 'later');
    return [{ epic, tasks, open, column }];
  });
}

/** True when an open question is one of the reasons the task cannot start. */
export const waitsForAnswer = (p: PlanningIndex, t: PlanningTask): boolean =>
  isOpen(t) && t.needs.questions.some((n) => p.question.get(n)?.status !== 'answered');

/** The other epics an epic's open tasks still wait for, and those whose open tasks wait for it. */
export function links(p: PlanningIndex, epic: number): { needs: number[]; unlocks: number[] } {
  const own = (p.tasksOfEpic.get(epic) ?? []).filter(isOpen);
  const others = (tasks: PlanningTask[]) =>
    [...new Set(tasks.filter((t) => t.epic !== epic).map((t) => t.epic))].sort((a, b) => a - b);
  const needs = own.flatMap((t) => t.needs.tasks).map((n) => p.task.get(n));
  const unlocks = own.flatMap((t) => p.tasksNeedingTask.get(t.number) ?? []);
  return {
    needs: others(needs.filter((t): t is PlanningTask => t !== undefined && isOpen(t))),
    unlocks: others(unlocks.filter(isOpen)),
  };
}

export const screensOf = (planning: Planning, epic: Epic): Screen[] =>
  epic.feature ? planning.map.screens.filter((s) => s.features.includes(epic.feature as string)) : [];

/** The request to hand to Claude for the picked tasks. */
export function requestText(planning: Planning, p: PlanningIndex, pick: number[], kind: 'build' | 'design'): string {
  const tasks = [...pick]
    .sort((a, b) => a - b)
    .map((n) => p.task.get(n))
    .filter((t): t is PlanningTask => t !== undefined);
  if (!tasks.length) return '';
  const list = tasks.map((t) => t.number).join(', ');
  if (kind === 'build') return `implement tasks ${list}`;
  const epics = [...new Set(tasks.map((t) => t.epic))].flatMap((n) => p.epic.get(n) ?? []);
  const lines = epics.map((e) => {
    const screens = screensOf(planning, e).map((s) => `${s.id} ${s.name} (${s.design})`);
    const feature = e.feature ? ` (${e.feature})` : '';
    return `- Epic ${e.number} ${e.title}${feature}: ${screens.join('; ') || 'no screen in the UI inventory'}`;
  });
  return [`design tasks ${list}`, ...lines].join('\n');
}

export type Edge = [from: number, to: number];
export type Node = { f: Feature; x: number; y: number };
export type Tree = { nodes: Node[]; edges: Edge[]; loose: Feature[]; width: number; height: number };
export const NODE = { width: 210, height: 64, gapX: 70, gapY: 12, gapTree: 40 };

/** Branches between open features: an open task of `from` is needed by an open task of `to`. */
export function branches(all: Feature[]): Edge[] {
  const owner = new Map(all.flatMap((f) => f.open.map((t) => [t.number, f.epic.number] as const)));
  const seen = new Set<string>();
  return all.flatMap((f) =>
    f.open
      .flatMap((t) => t.needs.tasks)
      .flatMap((n): Edge[] => {
        const from = owner.get(n);
        const key = `${from}>${f.epic.number}`;
        if (from === undefined || from === f.epic.number || seen.has(key)) return [];
        seen.add(key);
        return [[from, f.epic.number]];
      }),
  );
}

/** Every feature reachable from `start` along the edges, in one direction. */
export function reach(edges: Edge[], start: number, direction: 'down' | 'up'): Set<number> {
  const out = new Set<number>();
  const queue = [start];
  for (let n = queue.pop(); n !== undefined; n = queue.pop())
    for (const [a, b] of edges) {
      const [from, next] = direction === 'down' ? [a, b] : [b, a];
      if (from === n && next !== start && !out.has(next)) {
        out.add(next);
        queue.push(next);
      }
    }
  return out;
}

/** One bracket per connected group, largest first: a feature sits one round right of the deepest one it needs. */
export function tree(all: Feature[]): Tree {
  const open = all.filter((f) => f.open.length);
  const edges = branches(open);
  const byId = new Map(open.map((f) => [f.epic.number, f]));
  const into = new Map<number, number[]>();
  const out = new Map<number, number[]>();
  for (const [a, b] of edges) {
    out.set(a, [...(out.get(a) ?? []), b]);
    into.set(b, [...(into.get(b) ?? []), a]);
  }
  const depth = new Map<number, number>();
  const walking = new Set<number>();
  const round = (n: number): number => {
    const known = depth.get(n);
    if (known !== undefined) return known;
    walking.add(n);
    // A loop between features (possible inside one milestone filter) is cut where it closes.
    const d = Math.max(0, ...(into.get(n) ?? []).filter((m) => !walking.has(m)).map((m) => round(m) + 1));
    walking.delete(n);
    depth.set(n, d);
    return d;
  };
  const linked = new Set(edges.flat());
  const placed = new Set<number>();
  const groups: number[][] = [];
  for (const n of linked) {
    if (placed.has(n)) continue;
    const group = [n];
    placed.add(n);
    for (const m of group)
      for (const k of [...(out.get(m) ?? []), ...(into.get(m) ?? [])])
        if (!placed.has(k)) {
          placed.add(k);
          group.push(k);
        }
    groups.push(group);
  }
  groups.sort((a, b) => b.length - a.length);
  const nodes: Node[] = [];
  let top = 0;
  let width = 0;
  for (const group of groups) {
    const rounds: number[][] = [];
    for (const n of [...group].sort((a, b) => a - b)) (rounds[round(n)] ??= []).push(n);
    const at = new Map<number, number>();
    const spread = (list: number[]) => list.forEach((n, i) => at.set(n, i - (list.length - 1) / 2));
    rounds.forEach(spread);
    const mean = (ns: number[], own: number) =>
      ns.length ? ns.reduce((sum, m) => sum + (at.get(m) ?? 0), 0) / ns.length : own;
    // Barycentre sweeps, right then left, so that fewer branches cross.
    for (let pass = 0; pass < 6; pass++) {
      const forward = pass % 2 === 0;
      for (const list of forward ? rounds : [...rounds].reverse()) {
        const want = new Map(list.map((n) => [n, mean((forward ? into : out).get(n) ?? [], at.get(n) ?? 0)]));
        list.sort((a, b) => (want.get(a) ?? 0) - (want.get(b) ?? 0));
        spread(list);
      }
    }
    const rows = Math.max(...rounds.map((r) => r.length));
    const step = NODE.height + NODE.gapY;
    rounds.forEach((list, column) =>
      list.forEach((n, i) => {
        const f = byId.get(n);
        if (!f) return;
        const x = column * (NODE.width + NODE.gapX);
        nodes.push({ f, x, y: top + (i + (rows - list.length) / 2) * step });
        width = Math.max(width, x + NODE.width);
      }),
    );
    top += rows * step + NODE.gapTree;
  }
  return {
    nodes,
    edges,
    loose: open.filter((f) => !linked.has(f.epic.number)),
    width,
    height: Math.max(0, top - NODE.gapTree),
  };
}
