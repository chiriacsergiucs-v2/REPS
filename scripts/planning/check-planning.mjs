#!/usr/bin/env node
// Lossless and integrity check of the planning store (`planning/README.md`, owner decision 2026-12-15). Part of
// `pnpm docs:check`; run alone with `pnpm plan:check`. It reads the frozen sources independently of the migration's
// parsers, so a record lost or duplicated by the migration, or a later edit that drops one, fails the build.
import { createHash } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { definedIds, read, readJson } from './lib.mjs';
import { isMain } from '../lib/is-main.mjs';

/** Reads the store under `root`. */
export function loadStore(root) {
  const dir = `${root}/planning`;
  return {
    milestones: readJson(`${dir}/milestones.json`).milestones,
    epics: readJson(`${dir}/epics.json`).epics,
    tasks: readJson(`${dir}/tasks.json`).tasks,
    questions: readJson(`${dir}/questions.json`).questions,
    legal: readJson(`${dir}/legal.json`).legal,
    frozen: readJson(`${dir}/frozen.json`),
  };
}

/** Checks a store against the sources under `root`; returns every problem found and a one-line summary. */
export function checkPlanning(root, store = loadStore(root)) {
  const { milestones, epics, tasks, questions, legal, frozen } = store;
  const errors = [];
  const fail = (m) => errors.push(m);

  // 1. Shape: exactly the four milestones, unique numbers, valid references.
  const MS = ['mvp', 'pilot', 'v1', 'v2'];
  if (
    !isDeepStrictEqual(
      milestones.map((m) => m.id),
      MS,
    )
  )
    fail(`milestones must be exactly ${MS.join(', ')} in order`);
  const TASK_STATUS = ['todo', 'in progress', 'partly done', 'done', 'dropped'];
  const Q_STATUS = ['open', 'answered'];
  const Q_KIND = ['decision', 'action', 'risk'];
  const L_STATUS = ['open', 'recorded', 'needs review', 'fixed'];
  const numbers = (kind, list) => {
    const seen = new Set();
    for (const r of list) {
      if (!Number.isInteger(r.number) || r.number < 1)
        fail(`${kind} has an invalid number: ${JSON.stringify(r.number)}`);
      if (seen.has(r.number)) fail(`${kind} ${r.number} is numbered twice`);
      seen.add(r.number);
      if (typeof r.title !== 'string' || !r.title.trim()) fail(`${kind} ${r.number} has no title`);
    }
    return seen;
  };
  const epicNo = numbers('Epic', epics);
  const taskNo = numbers('Task', tasks);
  const qNo = numbers('Question', questions);
  const legalNo = numbers('Legal', legal);
  for (const t of tasks) {
    const at = `Task ${t.number}`;
    if (!epicNo.has(t.epic)) fail(`${at}: epic ${t.epic} does not exist`);
    if (!MS.includes(t.milestone)) fail(`${at}: milestone "${t.milestone}" is not one of ${MS.join(', ')}`);
    if (!TASK_STATUS.includes(t.status)) fail(`${at}: status "${t.status}" is not one of ${TASK_STATUS.join(', ')}`);
    for (const n of t.needs.tasks)
      if (!taskNo.has(n) || n === t.number) fail(`${at}: needs task ${n}, which is not another task`);
    for (const n of t.needs.questions) if (!qNo.has(n)) fail(`${at}: needs question ${n}, which does not exist`);
    for (const n of t.needs.legal) if (!legalNo.has(n)) fail(`${at}: names legal item ${n}, which does not exist`);
    for (const n of t.alsoEpics ?? []) if (!epicNo.has(n)) fail(`${at}: also serves epic ${n}, which does not exist`);
  }
  // A needs.tasks cycle would keep every task on it out of the ready list for good (Task 811; three-colour DFS as in
  // check-work-packages.mjs).
  const byNumber = new Map(tasks.map((t) => [t.number, t]));
  const colour = new Map();
  const visit = (n, path) => {
    if (colour.get(n) === 1) {
      fail(`needs.tasks cycle: ${[...path.slice(path.indexOf(n)), n].map((x) => `Task ${x}`).join(' → ')}`);
      return;
    }
    if (colour.get(n) === 2 || !byNumber.has(n)) return;
    colour.set(n, 1);
    for (const dep of byNumber.get(n).needs.tasks) visit(dep, [...path, n]);
    colour.set(n, 2);
  };
  for (const t of tasks) visit(t.number, []);
  for (const e of epics)
    for (const n of e.questions) if (!qNo.has(n)) fail(`Epic ${e.number}: question ${n} does not exist`);
  for (const q of questions) {
    if (!Q_STATUS.includes(q.status))
      fail(`Question ${q.number}: status "${q.status}" is not one of ${Q_STATUS.join(', ')}`);
    if (!Q_KIND.includes(q.kind)) fail(`Question ${q.number}: kind "${q.kind}" is not one of ${Q_KIND.join(', ')}`);
    if (q.status === 'answered' && !q.answer) fail(`Question ${q.number} is answered but has no answer`);
  }
  for (const l of legal)
    if (!L_STATUS.includes(l.status))
      fail(`Legal ${l.number}: status "${l.status}" is not one of ${L_STATUS.join(', ')}`);

  // 2. Lossless: every id the frozen sources define is kept, as an alias, by exactly one record.
  const records = [
    ...milestones.map((r) => [`Milestone ${r.id}`, r]),
    ...epics.map((r) => [`Epic ${r.number}`, r]),
    ...tasks.map((r) => [`Task ${r.number}`, r]),
    ...questions.map((r) => [`Question ${r.number}`, r]),
    ...legal.map((r) => [`Legal ${r.number}`, r]),
  ];
  const holder = new Map();
  for (const [name, r] of records)
    for (const id of r.was ?? []) {
      if (holder.has(id)) fail(`${id} is kept by both ${holder.get(id)} and ${name}`);
      holder.set(id, name);
    }
  const defined = definedIds(root);
  defined.set('F', new Set(readJson(`${root}/docs/flow-02/features.json`).map((f) => f.id)));
  const counts = [];
  for (const [family, set] of [...defined].sort(([a], [b]) => a.localeCompare(b))) {
    let kept = 0;
    for (const id of set) {
      if (holder.has(id)) kept++;
      else fail(`${id} (defined in the sources) is kept by no record`);
    }
    counts.push(`${family} ${kept}/${set.size}`);
  }
  for (const id of holder.keys()) {
    const family = id.replace(/-\d+$/, '');
    if (!defined.get(family)?.has(id)) fail(`${id} is kept by ${holder.get(id)} but no source defines it`);
  }

  // 3. Verbatim: every quoted source is still byte-for-byte in its file, and every JSON source equals its object.
  const cache = new Map();
  const retired = new Set(Object.keys(frozen.retired?.files ?? {}));
  const text = (f) => {
    if (!cache.has(f)) cache.set(f, read(`${root}/${f}`));
    return cache.get(f);
  };
  const jsonObjects = (f) => {
    const v = JSON.parse(text(f));
    return Array.isArray(v) ? v : (v.packages ?? v.mappings ?? []);
  };
  let quoted = 0;
  for (const [name, r] of records)
    for (const s of r.sources ?? []) {
      quoted++;
      if (retired.has(s.file)) continue;
      if (s.json !== undefined) {
        if (!jsonObjects(s.file).some((o) => isDeepStrictEqual(o, s.json)))
          fail(`${name}: JSON source no longer in ${s.file}`);
      } else if (!text(s.file).includes(s.text))
        fail(`${name}: quoted text no longer in ${s.file}: ${s.text.slice(0, 80)}`);
    }

  // 4. Frozen: the migrated sources are unchanged since the restructure.
  for (const [f, sha] of Object.entries(frozen.files)) {
    const now = createHash('sha256').update(text(f)).digest('hex');
    if (now !== sha) fail(`${f} changed after it was frozen on ${frozen.frozenOn}; edit planning/ instead`);
  }

  // 5. Goal runs: every step of every goal state file lands in exactly one history entry.
  const goalSteps = Object.keys(frozen.files).filter((f) => f.endsWith('.state.json'));
  const retiredGoals = new Set([...retired].map((f) => f.replace(/^goals\/|\.md$|\.state\.json$/g, '')));
  const histories = [...epics, ...tasks]
    .flatMap((r) => (r.history ?? []).filter((h) => h.goal))
    .filter((h) => !retiredGoals.has(h.goal));
  let steps = 0;
  for (const f of goalSteps) {
    const goal = f.replace(/^goals\/|\.state\.json$/g, '');
    for (const step of JSON.parse(text(f)).steps) {
      steps++;
      const n = histories.filter((h) => h.goal === goal && isDeepStrictEqual(h.step, step)).length;
      if (n !== 1) fail(`goal ${goal} step ${step.id} is in ${n} history entries, expected 1`);
    }
  }
  if (histories.length !== steps) fail(`${histories.length} goal history entries for ${steps} goal steps`);
  const summary =
    `plan:check ok: ${epics.length} epics, ${tasks.length} tasks, ${questions.length} questions, ${legal.length} legal items; ` +
    `ids kept ${counts.join(', ')}; ${quoted} quoted sources verbatim; ${Object.keys(frozen.files).length} frozen files; ` +
    `${steps} goal steps`;
  return { errors, summary };
}

if (isMain(import.meta.url)) {
  const { errors, summary } = checkPlanning(process.argv[2] ?? '.');
  if (errors.length) {
    console.error(`plan:check failed (${errors.length}):\n- ${errors.slice(0, 50).join('\n- ')}`);
    process.exit(1);
  }
  console.log(summary);
}
