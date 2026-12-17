#!/usr/bin/env node
// Applies a dashboard export to the planning store (`planning/README.md` › Dashboard export, owner decision
// 2026-12-15): answers to questions, milestone names and descriptions, task moves between milestones and status
// changes. `pick` is printed as one request and changes nothing. The export is validated whole first: any problem is
// reported with every other problem and nothing is written (typed errors, no silent clamping, QG-15).
//
//   pnpm plan:apply <file> [--root <dir>] [--date YYYY-MM-DD]
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const MILESTONES = ['mvp', 'pilot', 'v1', 'v2'];
export const TASK_STATUS = ['todo', 'in progress', 'partly done', 'done', 'dropped'];
export const KINDS = ['milestones', 'epics', 'tasks', 'questions', 'legal'];
const EXPORT_KEYS = ['kind', 'version', 'exportedAt', 'answers', 'milestones', 'tasks', 'pick'];
const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Reads the five record lists of the store under `root`. */
export function loadStore(root = '.') {
  const store = {};
  for (const kind of KINDS) store[kind] = JSON.parse(readFileSync(`${root}/planning/${kind}.json`, 'utf8'))[kind];
  return store;
}

/** The file text of one record list: 2-space JSON with a trailing newline, as the migration writes it. */
export const fileText = (kind, list) => `${JSON.stringify({ [kind]: list }, null, 2)}\n`;

/** Writes the named record lists of `store` back under `root`. */
export function saveStore(root, store, kinds = KINDS) {
  for (const kind of kinds) writeFileSync(`${root}/planning/${kind}.json`, fileText(kind, store[kind]));
}

/** Today as YYYY-MM-DD (UTC). */
export const today = () => new Date().toISOString().slice(0, 10);

const isObject = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);
const nonEmpty = (v) => typeof v === 'string' && v.trim() !== '';

/** Returns a copy of `record` with `key` set to `value`, placed after `after` when the key is new (key order kept). */
function withKey(record, key, value, after) {
  if (key in record) return { ...record, [key]: value };
  const out = {};
  for (const [k, v] of Object.entries(record)) {
    out[k] = v;
    if (k === after) out[key] = value;
  }
  if (!(key in out)) out[key] = value;
  return out;
}

/** Every problem with `exp` against `store`, as messages; empty when the export can be applied. */
export function validateExport(store, exp) {
  const errors = [];
  if (!isObject(exp)) return ['the export is not a JSON object'];
  if (exp.kind !== 'reps-planning-export')
    errors.push(`kind must be "reps-planning-export", got ${JSON.stringify(exp.kind)}`);
  if (exp.version !== 1) errors.push(`version must be 1, got ${JSON.stringify(exp.version)}`);
  for (const k of Object.keys(exp)) if (!EXPORT_KEYS.includes(k)) errors.push(`unknown field "${k}"`);
  if ('exportedAt' in exp && typeof exp.exportedAt !== 'string') errors.push('exportedAt must be a string');
  const list = (name) => {
    if (!(name in exp)) return [];
    if (Array.isArray(exp[name])) return exp[name];
    errors.push(`${name} must be a list`);
    return [];
  };
  const questions = new Set(store.questions.map((q) => q.number));
  const tasks = new Set(store.tasks.map((t) => t.number));
  const once = (name) => {
    const seen = new Set();
    return (n, at) => {
      if (seen.has(n)) errors.push(`${at}: ${name} ${n} is listed twice`);
      seen.add(n);
    };
  };
  const extra = (entry, allowed, at) => {
    for (const k of Object.keys(entry)) if (!allowed.includes(k)) errors.push(`${at}: unknown field "${k}"`);
  };

  const answerOnce = once('question');
  list('answers').forEach((a, i) => {
    const at = `answers[${i}]`;
    if (!isObject(a)) return errors.push(`${at}: not an object`);
    extra(a, ['question', 'answer'], at);
    if (!Number.isInteger(a.question) || !questions.has(a.question))
      errors.push(`${at}: question ${JSON.stringify(a.question)} does not exist`);
    else answerOnce(a.question, at);
    if (!nonEmpty(a.answer)) errors.push(`${at}: answer must be non-empty text`);
  });

  const milestoneOnce = once('milestone');
  list('milestones').forEach((m, i) => {
    const at = `milestones[${i}]`;
    if (!isObject(m)) return errors.push(`${at}: not an object`);
    extra(m, ['id', 'name', 'description'], at);
    if (!MILESTONES.includes(m.id))
      errors.push(`${at}: milestone id ${JSON.stringify(m.id)} is not one of ${MILESTONES.join(', ')}`);
    else milestoneOnce(m.id, at);
    if ('name' in m && !nonEmpty(m.name)) errors.push(`${at}: name must be non-empty text`);
    if ('description' in m && typeof m.description !== 'string') errors.push(`${at}: description must be text`);
    if (!('name' in m) && !('description' in m)) errors.push(`${at}: names neither a name nor a description`);
  });

  const taskOnce = once('task');
  list('tasks').forEach((t, i) => {
    const at = `tasks[${i}]`;
    if (!isObject(t)) return errors.push(`${at}: not an object`);
    extra(t, ['task', 'milestone', 'status'], at);
    if (!Number.isInteger(t.task) || !tasks.has(t.task))
      errors.push(`${at}: task ${JSON.stringify(t.task)} does not exist`);
    else taskOnce(t.task, at);
    if ('milestone' in t && !MILESTONES.includes(t.milestone))
      errors.push(`${at}: milestone ${JSON.stringify(t.milestone)} is not one of ${MILESTONES.join(', ')}`);
    if ('status' in t && !TASK_STATUS.includes(t.status))
      errors.push(`${at}: status ${JSON.stringify(t.status)} is not one of ${TASK_STATUS.join(', ')}`);
    if (!('milestone' in t) && !('status' in t)) errors.push(`${at}: names neither a milestone nor a status`);
  });

  const pickOnce = once('task');
  list('pick').forEach((n, i) => {
    const at = `pick[${i}]`;
    if (!Number.isInteger(n) || !tasks.has(n)) errors.push(`${at}: task ${JSON.stringify(n)} does not exist`);
    else pickOnce(n, at);
  });
  return errors;
}

/**
 * Applies `exp` to a copy of `store` on `date` (YYYY-MM-DD). Returns the new store, one line per change, the picked
 * tasks with their open questions, and the validation errors (when there are any, `store` is returned unchanged).
 */
export function applyExport(store, exp, date) {
  const errors = validateExport(store, exp);
  if (!DATE.test(String(date))) errors.push(`date must be YYYY-MM-DD, got ${JSON.stringify(date)}`);
  if (errors.length) return { store, changes: [], errors, pick: [], touched: [] };
  const next = structuredClone(store);
  const changes = [];
  const touched = new Set();

  for (const a of exp.answers ?? []) {
    const i = next.questions.findIndex((q) => q.number === a.question);
    const q = next.questions[i];
    if (q.status === 'answered' && q.answer === a.answer) continue;
    let updated = { ...q, status: 'answered', answer: a.answer };
    updated = withKey(updated, 'answeredOn', date, 'answer');
    next.questions[i] = updated;
    touched.add('questions');
    changes.push(`Question ${q.number} answered`);
  }

  for (const m of exp.milestones ?? []) {
    const i = next.milestones.findIndex((x) => x.id === m.id);
    const cur = next.milestones[i];
    const said = [];
    const updated = { ...cur };
    if ('name' in m && m.name !== cur.name) {
      updated.name = m.name;
      said.push('name');
    }
    if ('description' in m && m.description !== cur.description) {
      updated.description = m.description;
      said.push('description');
    }
    if (!said.length) continue;
    next.milestones[i] = updated;
    touched.add('milestones');
    changes.push(`Milestone ${m.id}: ${said.join(' and ')} changed`);
  }

  for (const t of exp.tasks ?? []) {
    const i = next.tasks.findIndex((x) => x.number === t.task);
    const cur = next.tasks[i];
    const notes = [];
    const updated = { ...cur };
    if ('milestone' in t && t.milestone !== cur.milestone) {
      notes.push(`moved from milestone ${cur.milestone} to ${t.milestone}`);
      updated.milestone = t.milestone;
    }
    if ('status' in t && t.status !== cur.status) {
      notes.push(`status changed from ${cur.status} to ${t.status}`);
      updated.status = t.status;
    }
    if (!notes.length) continue;
    const note = `${notes.join('; ')} (plan:apply from the dashboard export)`;
    updated.history = [...cur.history, { date, note: note[0].toUpperCase() + note.slice(1) }];
    next.tasks[i] = updated;
    touched.add('tasks');
    changes.push(`Task ${cur.number}: ${notes.join('; ')}`);
  }

  const qByNo = new Map(next.questions.map((q) => [q.number, q]));
  const pick = (exp.pick ?? []).map((n) => {
    const t = next.tasks.find((x) => x.number === n);
    const open = t.needs.questions.map((q) => qByNo.get(q)).filter((q) => q && q.status === 'open');
    return { number: n, title: t.title, questions: open.map((q) => ({ number: q.number, title: q.title })) };
  });
  return { store: next, changes, errors: [], pick, touched: KINDS.filter((k) => touched.has(k)) };
}

/** The `pick` request as printed lines. */
export function pickText(pick) {
  if (!pick.length) return [];
  const lines = [`implement tasks ${pick.map((p) => p.number).join(', ')}`];
  for (const p of pick) {
    lines.push(`- Task ${p.number}: ${p.title}`);
    for (const q of p.questions) lines.push(`  - open Question ${q.number}: ${q.title}`);
  }
  return lines;
}

/** Parses `--root <dir>` and `--date <d>` plus positional arguments. */
export function parseArgs(argv) {
  const out = { root: '.', date: today(), rest: [] };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--root') out.root = argv[++i];
    else if (argv[i] === '--date') out.date = argv[++i];
    else out.rest.push(argv[i]);
  }
  return out;
}

function main() {
  const { root, date, rest } = parseArgs(process.argv.slice(2));
  if (rest.length !== 1 || !root) {
    console.error('usage: pnpm plan:apply <export.json> [--root <dir>] [--date YYYY-MM-DD]');
    process.exit(1);
  }
  let exp;
  try {
    exp = JSON.parse(readFileSync(rest[0], 'utf8'));
  } catch (e) {
    console.error(`plan:apply: cannot read the export: ${e instanceof Error ? e.message : String(e)}`);
    process.exit(1);
  }
  const result = applyExport(loadStore(root), exp, date);
  if (result.errors.length) {
    console.error(
      `plan:apply rejected the export (${result.errors.length}); nothing written:\n- ${result.errors.join('\n- ')}`,
    );
    process.exit(1);
  }
  saveStore(root, result.store, result.touched);
  console.log(
    `plan:apply: ${result.changes.length} change(s)${result.touched.length ? ` in ${result.touched.join(', ')}` : ''}`,
  );
  for (const c of result.changes) console.log(`- ${c}`);
  for (const line of pickText(result.pick)) console.log(line);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
