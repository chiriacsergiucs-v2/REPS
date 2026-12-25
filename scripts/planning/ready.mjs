#!/usr/bin/env node
// `pnpm plan:ready [--milestone mvp|pilot|v1|v2] [--json]`: the tasks that can start now (planning/README.md, D-728).
// A task is ready when it is not done or dropped, every question it needs is answered, every task it needs is done or
// dropped, and not every task it needs is dropped (owner 2026-12-15, D-515: a task whose needed tasks were all dropped
// has nothing to build on; a mix of done and dropped is ready). Legal items are warnings and never make a task unready
// (operating-model §7.4). `goals/run.md` reads this list at the start of a run.
import { MILESTONES } from './apply.mjs';
import { readJson } from './lib.mjs';
import { isMain } from '../lib/is-main.mjs';

/** The ready tasks of a store, optionally of one milestone, in task-number order. */
export function readyTasks(store, milestone) {
  const questions = new Map(store.questions.map((q) => [q.number, q]));
  const tasks = new Map(store.tasks.map((t) => [t.number, t]));
  const closed = (t) => t.status === 'done' || t.status === 'dropped';
  return store.tasks
    .filter((t) => !closed(t) && (!milestone || t.milestone === milestone))
    .filter((t) => t.needs.questions.every((n) => questions.get(n)?.status === 'answered'))
    .filter((t) => t.needs.tasks.every((n) => tasks.has(n) && closed(tasks.get(n))))
    .filter((t) => t.needs.tasks.length === 0 || t.needs.tasks.some((n) => tasks.get(n).status !== 'dropped'))
    .sort((a, b) => a.number - b.number);
}

if (isMain(import.meta.url)) {
  const args = process.argv.slice(2);
  const milestone = args.includes('--milestone') ? args[args.indexOf('--milestone') + 1] : undefined;
  if (args.includes('--milestone') && !MILESTONES.includes(milestone)) {
    console.error(`plan:ready: --milestone must be one of ${MILESTONES.join(', ')}, got ${milestone ?? 'nothing'}`);
    process.exit(1);
  }
  const store = {
    tasks: readJson('planning/tasks.json').tasks,
    questions: readJson('planning/questions.json').questions,
    epics: readJson('planning/epics.json').epics,
  };
  const ready = readyTasks(store, milestone);
  const epic = new Map(store.epics.map((e) => [e.number, e.title]));
  if (args.includes('--json')) {
    console.log(
      JSON.stringify(ready.map((t) => ({ task: t.number, title: t.title, epic: t.epic, legal: t.needs.legal }))),
    );
  } else {
    for (const t of ready)
      console.log(
        `Task ${t.number} [${t.milestone}] ${t.title} (epic ${t.epic}: ${epic.get(t.epic)})` +
          (t.status === 'todo' ? '' : ` (${t.status})`) +
          (t.needs.legal.length ? ` warning: legal ${t.needs.legal.join(', ')}` : ''),
      );
    console.log(`${ready.length} ready${milestone ? ` in ${milestone}` : ''}`);
  }
}
