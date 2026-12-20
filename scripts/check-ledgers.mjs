#!/usr/bin/env node
// Ledger check (WP-014, QG-19): docs/backlog.md has one row per work package (and BL-### rows for later changes), a
// known status, and evidence for Done (sha, pull request or run id), Blocked (a blocker id) and Partially done (a G id);
// docs/gaps.md and docs/gaps-archive.md use the gap format with unique G ids, cost S/M/L, Open here and Done or Dropped
// in the archive with evidence; every G id cited in docs/ exists in one of the two files. A negative self-test runs
// first: injected defects must fail.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { isMain } from './lib/is-main.mjs';

const BACKLOG_HEAD = ['ID', 'Item', 'Status', 'Evidence'];
const GAP_HEAD = ['ID', 'Item', 'Blocker', 'Unblocked by', 'Cost', 'Status', 'Evidence'];
const STATUSES = ['Not started', 'In progress', 'Partially done', 'Blocked', 'Done'];
const PROOF = /\b[0-9a-f]{7,40}\b|#\d+|\brun \d+/;
const BLOCKER = /\bOD-\d\b|OPEN-\d{3}|\bOA-\d+\b|GAP-\d{3}|\bG-\d{3}\b/;
const NONE = new Set(['', '—', '-']);
// Furniture Builder's own gap ids appear in the reference documents about it and on lines that cite it (FB, its
// delivery trace DT or engineering reference ER, or its GAPS.md); they are not Reps gaps. The generated integrated draft
// and the review passes are skipped, as in check-refs.mjs: their sources are checked.
const FOREIGN_FILES = new Set(['docs/flow-01/engineering-reference.md', 'docs/flow-01/delivery-trace.md']);
const FOREIGN_LINE = /\bFB\b|Furniture Builder|\bDT\b|\bER §|docs\/adr\/GAPS\.md/;
const SKIPPED = (p) => p.startsWith('docs/flow-09/review-pass-') || p === 'docs/flow-09/integrated-baseline-draft.md';

/** Rows of the first table whose header equals `head`; errors for a missing or different header. */
function table(text, head, file, errors) {
  const lines = text.split('\n');
  const at = lines.findIndex((l) => /^\|/.test(l));
  if (at < 0) {
    errors.push(`${file}: no table`);
    return [];
  }
  const cells = (l) =>
    l
      .trim()
      .replace(/^\||\|$/g, '')
      .split('|')
      .map((s) => s.trim());
  if (JSON.stringify(cells(lines[at])) !== JSON.stringify(head))
    errors.push(`${file}: header is "${lines[at].trim()}", expected | ${head.join(' | ')} |`);
  const rows = [];
  for (let i = at + 2; i < lines.length && /^\|/.test(lines[i]); i++) {
    const c = cells(lines[i]);
    if (c.length !== head.length) errors.push(`${file}:${i + 1}: ${c.length} cells, expected ${head.length}`);
    rows.push({ line: i + 1, ...Object.fromEntries(head.map((h, k) => [h, c[k] ?? ''])) });
  }
  return rows;
}

export function analyze({ backlog, gaps, archive, wps, cited }) {
  const errors = [];
  const b = table(backlog, BACKLOG_HEAD, 'docs/backlog.md', errors);
  const seen = new Set();
  for (const r of b) {
    const at = `docs/backlog.md:${r.line} ${r.ID}`;
    if (!/^(WP|BL)-\d{3}$/.test(r.ID)) errors.push(`${at}: id must be WP-### or BL-###`);
    if (seen.has(r.ID)) errors.push(`${at}: duplicate id`);
    seen.add(r.ID);
    if (!r.Item) errors.push(`${at}: no item`);
    if (!STATUSES.includes(r.Status)) errors.push(`${at}: status "${r.Status}" is not one of ${STATUSES.join(', ')}`);
    if (r.Status === 'Done' && !PROOF.test(r.Evidence))
      errors.push(`${at}: Done without a sha, pull request or run id`);
    if (r.Status === 'Blocked' && !BLOCKER.test(r.Evidence)) errors.push(`${at}: Blocked without a blocker id`);
    if (r.Status === 'Partially done' && !/\bG-\d{3}\b/.test(r.Evidence))
      errors.push(`${at}: Partially done without a G id`);
  }
  for (const w of wps) if (!seen.has(w.id)) errors.push(`docs/backlog.md: no row for ${w.id}`);
  const known = new Set(wps.map((w) => w.id));
  for (const id of seen)
    if (id.startsWith('WP-') && !known.has(id)) errors.push(`docs/backlog.md: ${id} is not in work-packages.json`);

  const ids = new Set();
  for (const [file, text, allowed] of [
    ['docs/gaps.md', gaps, ['Open']],
    ['docs/gaps-archive.md', archive, ['Done', 'Dropped']],
  ])
    for (const r of table(text, GAP_HEAD, file, errors)) {
      const at = `${file}:${r.line} ${r.ID}`;
      if (!/^G-\d{3}$/.test(r.ID)) errors.push(`${at}: id must be G-###`);
      if (ids.has(r.ID)) errors.push(`${at}: duplicate id`);
      ids.add(r.ID);
      for (const k of ['Item', 'Blocker', 'Unblocked by']) if (NONE.has(r[k])) errors.push(`${at}: empty ${k}`);
      if (!['S', 'M', 'L'].includes(r.Cost)) errors.push(`${at}: cost "${r.Cost}" is not S, M or L`);
      if (!allowed.includes(r.Status))
        errors.push(`${at}: status "${r.Status}" is not ${allowed.join(' or ')} in this file`);
      if (r.Status === 'Done' && !PROOF.test(r.Evidence))
        errors.push(`${at}: Done without a sha, pull request or run id`);
      if (r.Status === 'Dropped' && NONE.has(r.Evidence)) errors.push(`${at}: Dropped without the decision and reason`);
    }
  for (const [file, text] of Object.entries(cited)) {
    if (FOREIGN_FILES.has(file)) continue;
    const local = text
      .split('\n')
      .filter((l) => !FOREIGN_LINE.test(l))
      .join('\n');
    for (const m of new Set(local.match(/\bG-\d{3}\b/g) ?? []))
      if (!ids.has(m)) errors.push(`${file}: cites unknown ${m}`);
  }
  const open = gaps.split('\n').filter((l) => /^\| G-\d{3} /.test(l)).length;
  return { errors, summary: `${b.length} backlog rows, ${ids.size} gap ids (${open} open)` };
}

export function load() {
  const walk = (d) =>
    readdirSync(d).flatMap((n) => {
      const p = join(d, n);
      return statSync(p).isDirectory() ? walk(p) : /\.(md|json)$/.test(p) ? [p] : [];
    });
  const read = (p) => readFileSync(p, 'utf8');
  return {
    backlog: read('docs/backlog.md'),
    gaps: read('docs/gaps.md'),
    archive: read('docs/gaps-archive.md'),
    wps: JSON.parse(read('docs/flow-07/work-packages.json')),
    cited: Object.fromEntries(
      walk('docs')
        .filter((p) => !SKIPPED(p))
        .map((p) => [p, read(p)]),
    ),
  };
}

export function selfTest(real) {
  const firstRow = real.backlog.split('\n').find((l) => /^\| WP-\d{3} /.test(l));
  const gapRow = real.gaps.split('\n').find((l) => /^\| G-\d{3} /.test(l)) ?? '| G-001 | x | y | z | S | Open | — |';
  const cases = [
    ['a duplicate backlog id', { backlog: `${real.backlog.trimEnd()}\n${firstRow}\n` }, 'duplicate id'],
    [
      'Done without evidence',
      { backlog: real.backlog.replace(firstRow, firstRow.replace(/\| [^|]+ \| [^|]+ \|$/, '| Done | — |')) },
      'Done without',
    ],
    ['an unknown cited gap id', { cited: { ...real.cited, 'docs/x.md': 'see G-999' } }, 'unknown G-999'],
    ['a bad cost', { gaps: real.gaps.replace(gapRow, gapRow.replace(/\| [SML] \| Open \|/, '| XL | Open |')) }, 'cost'],
    ['a missing package row', { backlog: real.backlog.replace(`${firstRow}\n`, '') }, 'no row for'],
  ];
  const problems = [];
  for (const [name, patch, needle] of cases)
    if (!analyze({ ...real, ...patch }).errors.some((e) => e.includes(needle)))
      problems.push(`self-test did not catch ${name}`);
  return problems;
}

if (isMain(import.meta.url)) {
  const real = load();
  const { errors, summary } = analyze(real);
  const all = [...selfTest(real).map((p) => `self-test: ${p}`), ...errors];
  if (all.length) {
    console.error(all.map((e) => `FAIL ${e}`).join('\n'));
    process.exit(1);
  }
  console.log(`ledgers: self-test passed (5 injected defects caught); ${summary}`);
}
