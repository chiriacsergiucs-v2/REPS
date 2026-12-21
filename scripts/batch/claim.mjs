#!/usr/bin/env node
// Conflict guard for parallel goal batches (goals/ledger-rest-2026-12-21.md, G0).
// Claims live in the git common dir, so every worktree of one checkout shares them.
//   claim <batch> <path...>        take files or folders; exit 1 on overlap with a live batch or a hot file
//   items <batch> <item...>        register the batch's items for progress
//   done <batch> <item>            mark an item done and print the progress line
//   progress [batch]               print "<batch>: X/Y done" and one line per item
//   next-migration <batch>         hand out a unique migration timestamp above all others
//   check <batch> [base]           exit 1 when the diff against base leaves the claims or touches a hot file
//   release <batch>                end the batch
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { isMain } from '../lib/is-main.mjs';

/** Files that many batches append to: only the host edits them, serially (workers write fragments to .batch-out/). */
export const HOT = [
  'planning/',
  'docs/flow-04/contracts.md',
  'supabase/tests/api_surface.sql',
  'supabase/tests/data_paths.json',
  'packages/i18n/src/ro',
  'docs/goal-progress.md',
  'pnpm-lock.yaml',
];

const MIGRATIONS = 'supabase/migrations';

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
const dir = () => {
  const d = join(git('rev-parse', '--path-format=absolute', '--git-common-dir'), 'batch-claims');
  mkdirSync(d, { recursive: true });
  return d;
};
const file = (batch) => join(dir(), `${batch.replace(/[^A-Za-z0-9_-]/g, '_')}.json`);
const load = (batch) =>
  existsSync(file(batch))
    ? JSON.parse(readFileSync(file(batch), 'utf8'))
    : { batch, files: [], items: {}, migrations: [] };
const save = (s) => writeFileSync(file(s.batch), JSON.stringify(s, null, 2));
const all = () =>
  readdirSync(dir())
    .filter((f) => f.endsWith('.json'))
    .map((f) => JSON.parse(readFileSync(join(dir(), f), 'utf8')));

const norm = (p) => p.replace(/^\.\//, '');
/** A claim covers a path when equal or a folder prefix (trailing slash or path segment). */
export const covers = (claim, path) => {
  const c = norm(claim);
  const p = norm(path);
  return p === c || p.startsWith(c.endsWith('/') ? c : `${c}/`);
};
export const overlaps = (a, b) => covers(a, b) || covers(b, a);
export const isHot = (p) => HOT.some((h) => norm(p) === h || norm(p).startsWith(h));

const out = (s) => process.stdout.write(`${s}\n`);
const fail = (s) => {
  process.stderr.write(`${s}\n`);
  process.exit(1);
};

const progressLines = (s) => {
  const ids = Object.keys(s.items);
  const n = ids.filter((i) => s.items[i]).length;
  return [`${s.batch}: ${n}/${ids.length} done`, ...ids.map((i) => `  ${s.items[i] ? '[x]' : '[ ]'} ${i}`)];
};

const stamp = (d) => d.toISOString().replace(/[-:T]/g, '').slice(0, 14);
const parse = (t) =>
  new Date(
    `${t.slice(0, 4)}-${t.slice(4, 6)}-${t.slice(6, 8)}T${t.slice(8, 10)}:${t.slice(10, 12)}:${t.slice(12, 14)}Z`,
  );

export function main(argv) {
  const [cmd, batch, ...rest] = argv;
  if (cmd === 'progress') {
    const list = batch ? [load(batch)] : all();
    for (const s of list) for (const l of progressLines(s)) out(l);
    return;
  }
  if (!cmd || !batch) fail('usage: claim.mjs <claim|items|done|progress|next-migration|check|release> <batch> ...');
  if (cmd === 'claim') {
    if (!rest.length) fail('claim: no paths');
    const s = load(batch);
    for (const p of rest) {
      if (isHot(p))
        fail(`claim: ${p} is a hot file; only the host edits it (write a fragment to .batch-out/${batch}/)`);
      for (const o of all().filter((x) => x.batch !== batch)) {
        const hit = o.files.find((f) => overlaps(f, p));
        if (hit) fail(`claim: ${p} overlaps ${hit} held by batch ${o.batch}`);
      }
    }
    s.files = [...new Set([...s.files, ...rest.map(norm)])];
    save(s);
    return out(`${batch}: ${s.files.length} claims`);
  }
  if (cmd === 'items') {
    const s = load(batch);
    for (const i of rest) s.items[i] ??= false;
    save(s);
    return out(progressLines(s)[0]);
  }
  if (cmd === 'done') {
    const s = load(batch);
    if (!(rest[0] in s.items)) fail(`done: ${rest[0]} is not an item of ${batch}`);
    s.items[rest[0]] = true;
    save(s);
    return out(progressLines(s)[0]);
  }
  if (cmd === 'next-migration') {
    const lock = join(dir(), '.migration-lock');
    for (let i = 0; ; i += 1) {
      try {
        mkdirSync(lock);
        break;
      } catch {
        if (i > 200) fail('next-migration: lock busy');
        Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 50);
      }
    }
    try {
      const names = existsSync(MIGRATIONS)
        ? readdirSync(MIGRATIONS)
            .map((f) => f.slice(0, 14))
            .filter((t) => /^\d{14}$/.test(t))
        : [];
      const taken = [...names, ...all().flatMap((x) => x.migrations)].sort();
      const top = taken.length ? taken[taken.length - 1] : '20260101000000';
      const next = stamp(new Date(parse(top).getTime() + 60_000));
      const s = load(batch);
      s.migrations.push(next);
      save(s);
      return out(next);
    } finally {
      rmSync(lock, { recursive: true, force: true });
    }
  }
  if (cmd === 'check') {
    const s = load(batch);
    const base = rest[0] ?? 'origin/main';
    const changed = new Set(
      [
        ...git('diff', '--name-only', base).split('\n'),
        ...git('ls-files', '--others', '--exclude-standard').split('\n'),
      ].filter(Boolean),
    );
    const bad = [];
    for (const p of changed) {
      if (p.startsWith('.batch-out/')) continue;
      if (isHot(p)) bad.push(`${p}: hot file`);
      else if (p.startsWith(`${MIGRATIONS}/`) && !s.migrations.some((m) => p.startsWith(`${MIGRATIONS}/${m}_`)))
        bad.push(`${p}: migration timestamp not allocated to ${batch}`);
      else if (!p.startsWith(`${MIGRATIONS}/`) && !s.files.some((f) => covers(f, p))) bad.push(`${p}: outside claims`);
    }
    if (bad.length) fail(`check ${batch}: ${bad.length} problem(s)\n${bad.join('\n')}`);
    return out(`check ${batch}: ${changed.size} files inside claims`);
  }
  if (cmd === 'release') {
    rmSync(file(batch), { force: true });
    return out(`${batch}: released`);
  }
  fail(`unknown command ${cmd}`);
}

if (isMain(import.meta.url)) main(process.argv.slice(2));
