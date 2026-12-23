#!/usr/bin/env node
// Conflict guard for parallel goal batches (goals/ledger-rest-2026-12-21.md, G0).
// Claims live in the git common dir, so every worktree of one checkout shares them.
//   claim <batch> <path...>        take files (a folder only with --folder); exit 1 on overlap with a live batch or a hot file
//   items <batch> <item...>        register the batch's items for progress
//   done <batch> <item>            mark an item done and print the progress line
//   progress [batch]               print "<batch>: X/Y done" and one line per item
//   next-migration <batch>         hand out a unique migration timestamp above all others
//   next-contract-id <batch> <family>  hand out the next free contract id of a family (ID, CH, FO, ST, TR ...), above docs/flow-04/contracts.md and every id already handed out
//   check <batch> [base]           exit 1 when the diff against base leaves the claims or touches a hot file
//   release <batch>                end the batch (frees its claims; allocated timestamps stay taken)
// A batch holds its claims until `release`; there is no expiry. Run from anywhere in the checkout: paths are repo-root relative.
// The host skips `check` for its own hot-file edits.
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, posix } from 'node:path';
import { isMain } from '../lib/is-main.mjs';

/** Files that many batches append to: only the host edits them, serially (workers write fragments to .batch-out/). */
export const HOT = [
  'planning/',
  'docs/flow-04/contracts.md',
  'supabase/tests/api_surface.sql',
  'supabase/tests/data_paths.json',
  'docs/goal-progress.md',
  'pnpm-lock.yaml',
];

const MIGRATIONS = 'supabase/migrations';
const HOT_RE = [/^packages\/i18n\/src\/ro[-.][^/]*$/];

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
const gitZ = (...args) => execFileSync('git', args, { encoding: 'utf8' }).split('\0').filter(Boolean);
const dir = () => {
  const d = join(git('rev-parse', '--path-format=absolute', '--git-common-dir'), 'batch-claims');
  mkdirSync(d, { recursive: true });
  return d;
};
const file = (batch) => join(dir(), `${batch}.json`);
const allocLog = () => join(dir(), '.allocated.json');
const contractLog = () => join(dir(), '.contract-ids.txt');
const allocated = () => (existsSync(allocLog()) ? JSON.parse(readFileSync(allocLog(), 'utf8')) : []);
const writeAtomic = (f, text) => {
  const tmp = `${f}.${process.pid}.tmp`;
  writeFileSync(tmp, text);
  renameSync(tmp, f);
};
const load = (batch) =>
  existsSync(file(batch))
    ? JSON.parse(readFileSync(file(batch), 'utf8'))
    : { batch, files: [], items: {}, migrations: [] };
const save = (s) => writeAtomic(file(s.batch), JSON.stringify(s, null, 2));
const all = () =>
  readdirSync(dir())
    .filter((f) => f.endsWith('.json') && !f.startsWith('.'))
    .map((f) => JSON.parse(readFileSync(join(dir(), f), 'utf8')));

const norm = (p) => {
  const n = posix.normalize(p.replaceAll('\\', '/')).replace(/\/$/, '');
  if (!n || n === '.' || n.startsWith('/') || n === '..' || n.startsWith('../')) throw new Error(`bad path: ${p}`);
  return n;
};
/** A claim covers a path when equal or a folder prefix (trailing slash or path segment). */
export const covers = (claim, path) => {
  const c = norm(claim);
  const p = norm(path);
  return p === c || p.startsWith(c.endsWith('/') ? c : `${c}/`);
};
export const overlaps = (a, b) => covers(a, b) || covers(b, a);
export const isHot = (p) => {
  const n = norm(p);
  return (
    HOT.some((h) => n === h.replace(/\/$/, '') || n.startsWith(h.endsWith('/') ? h : `${h}/`)) ||
    HOT_RE.some((r) => r.test(n))
  );
};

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

const lockDir = () => join(dir(), '.lock');
/** The lock this process holds (its folder and the owner token written in it), or null. */
let held = null;
/** Frees the lock only while this process still owns it: a stale lock may have been reclaimed by another batch. */
function freeLock() {
  if (!held) return;
  const { lock, token } = held;
  held = null;
  try {
    if (readFileSync(join(lock, 'owner'), 'utf8') === token) rmSync(lock, { recursive: true, force: true });
  } catch {
    /* reclaimed meanwhile */
  }
}
process.on('exit', freeLock); // `fail` exits the process inside the lock
/** One mkdir lock for every write; a lock older than 30 s is a crashed holder and is reclaimed. */
function withLock(fn) {
  for (let i = 0; ; i += 1) {
    try {
      mkdirSync(lockDir());
      break;
    } catch (e) {
      if (e.code !== 'EEXIST') throw e;
      try {
        if (Date.now() - statSync(lockDir()).mtimeMs > 30_000) rmSync(lockDir(), { recursive: true, force: true });
      } catch {
        /* released meanwhile */
      }
      if (i > 400) fail('lock busy');
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 50);
    }
  }
  held = { lock: lockDir(), token: `${process.pid} ${randomUUID()}` };
  writeFileSync(join(held.lock, 'owner'), held.token);
  try {
    return fn();
  } finally {
    freeLock();
  }
}

const mainMigrations = (base) => {
  try {
    return gitZ('ls-tree', '-z', '--name-only', base, `${MIGRATIONS}/`).map((f) => f.split('/').pop().slice(0, 14));
  } catch {
    return [];
  }
};

export function main(argv) {
  process.chdir(git('rev-parse', '--show-toplevel'));
  const [cmd, batch, ...rest] = argv;
  if (cmd === 'progress') {
    if (batch && !existsSync(file(batch))) fail(`progress: unknown batch ${batch}`);
    const list = batch ? [load(batch)] : all();
    for (const s of list) for (const l of progressLines(s)) out(l);
    return;
  }
  if (!cmd || !batch)
    fail('usage: claim.mjs <claim|items|done|progress|next-migration|next-contract-id|check|release> <batch> ...');
  if (!/^[A-Za-z0-9_-]+$/.test(batch)) fail(`bad batch name ${batch}: use letters, digits, - and _`);
  try {
    return run(cmd, batch, rest);
  } catch (e) {
    if (String(e.message).startsWith('bad path')) fail(e.message);
    throw e;
  }
}

function run(cmd, batch, rest) {
  if (cmd === 'claim') {
    if (!rest.length) fail('claim: no paths');
    return withLock(() => {
      const s = load(batch);
      const folderOk = rest.includes('--folder');
      const mine = rest.filter((r) => r !== '--folder').map(norm);
      for (const p of mine) {
        if (!folderOk && existsSync(p) && statSync(p).isDirectory())
          fail(`claim: ${p} is a folder; claim the files you edit, or pass --folder to take the whole folder`);
        if (isHot(p))
          fail(`claim: ${p} is a hot file; only the host edits it (write a fragment to .batch-out/${batch}/)`);
        for (const o of all().filter((x) => x.batch !== batch)) {
          const hit = o.files.find((f) => overlaps(f, p));
          if (hit) fail(`claim: ${p} overlaps ${hit} held by batch ${o.batch}`);
        }
      }
      s.files = [...new Set([...s.files, ...mine])];
      save(s);
      out(`${batch}: ${s.files.length} claims`);
    });
  }
  if (cmd === 'items') {
    if (!rest.length) fail('items: no items');
    return withLock(() => {
      const s = load(batch);
      for (const i of rest) s.items[i] ??= false;
      save(s);
      out(progressLines(s)[0]);
    });
  }
  if (cmd === 'done') {
    return withLock(() => {
      const s = load(batch);
      if (!(rest[0] in s.items)) fail(`done: ${rest[0]} is not an item of ${batch}`);
      s.items[rest[0]] = true;
      save(s);
      out(progressLines(s)[0]);
    });
  }
  if (cmd === 'next-migration') {
    return withLock(() => {
      const names = existsSync(MIGRATIONS) ? readdirSync(MIGRATIONS).map((f) => f.slice(0, 14)) : [];
      const taken = [...names, ...mainMigrations(rest[0] ?? 'origin/main'), ...allocated()]
        .filter((t) => /^\d{14}$/.test(t))
        .sort();
      const top = taken.length ? taken[taken.length - 1] : '20260101000000';
      const next = stamp(new Date(parse(top).getTime() + 60_000));
      writeAtomic(allocLog(), JSON.stringify([...allocated(), next]));
      const s = load(batch);
      s.migrations.push(next);
      save(s);
      out(next);
    });
  }
  if (cmd === 'next-contract-id') {
    const family = (rest[0] ?? '').toUpperCase();
    if (!/^[A-Z]{2}$/.test(family)) fail('next-contract-id: give a family such as ID, CH, FO, ST or TR');
    return withLock(() => {
      const docs = ['docs/flow-04/contracts.md']
        .filter((f) => existsSync(f))
        .map((f) => readFileSync(f, 'utf8'))
        .concat(existsSync(contractLog()) ? [readFileSync(contractLog(), 'utf8')] : []);
      const re = new RegExp(`C-${family}-(\\d+)`, 'g');
      const top = Math.max(0, ...docs.flatMap((d) => [...d.matchAll(re)].map((m) => Number(m[1]))));
      const next = `C-${family}-${String(top + 1).padStart(2, '0')}`;
      writeAtomic(contractLog(), `${existsSync(contractLog()) ? readFileSync(contractLog(), 'utf8') : ''}${next}\n`);
      out(next);
    });
  }
  if (cmd === 'check') {
    if (!existsSync(file(batch))) fail(`check: unknown batch ${batch}`);
    const s = load(batch);
    const base = git('merge-base', 'HEAD', rest[0] ?? 'origin/main');
    const changed = new Set([
      ...gitZ('diff', '--no-renames', '--name-only', '-z', base),
      ...gitZ('ls-files', '--others', '--exclude-standard', '-z', '--full-name'),
    ]);
    const bad = [];
    const added = new Set([
      ...gitZ('diff', '--no-renames', '--diff-filter=A', '--name-only', '-z', base),
      ...gitZ('ls-files', '--others', '--exclude-standard', '-z', '--full-name'),
    ]);
    for (const p of changed) {
      if (p.startsWith('.batch-out/')) continue;
      // a NEW per-batch key file (packages/i18n/src/ro-<batch>.ts) is not hot: only the merged tables are
      if (added.has(p) && HOT_RE.some((r) => r.test(p)) && !HOT.some((h) => p.startsWith(h))) {
        if (!s.files.some((f) => covers(f, p))) bad.push(`${p}: outside claims`);
        continue;
      }
      if (isHot(p)) bad.push(`${p}: hot file`);
      else if (p.startsWith(`${MIGRATIONS}/`)) {
        if (!s.migrations.some((m) => p.startsWith(`${MIGRATIONS}/${m}_`)))
          bad.push(`${p}: migration timestamp not allocated to ${batch}`);
      } else if (!s.files.some((f) => covers(f, p))) bad.push(`${p}: outside claims`);
    }
    if (bad.length) fail(`check ${batch}: ${bad.length} problem(s)\n${bad.join('\n')}`);
    return out(`check ${batch}: ${changed.size} files inside claims`);
  }
  if (cmd === 'release') {
    return withLock(() => {
      rmSync(file(batch), { force: true });
      out(`${batch}: released`);
    });
  }
  fail(`unknown command ${cmd}`);
}

if (isMain(import.meta.url)) main(process.argv.slice(2));
