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
