#!/usr/bin/env node
// G-005, goal check C2 of goals/reports/reps-v1-flow-2026-12-08.md: every claim about Furniture Builder (FB) carries a citation. A script
// cannot tell a claim from a passing mention, and it cannot reach the FB repository, so this checks PRESENCE only: each
// line, list item or table row of the stage documents that names Furniture Builder must also hold a citation form
// (file:line, a path in backticks, `FB ADR-nnn`, `ER §`, PR #n, run id, commit sha). It does not check that a citation
// is accurate; that stays an independent re-read at the pinned commit (docs/flow-09/review-pass-5-hostile.md).
// Mentions that had no citation when this check was added are listed in docs/flow-09/fb-citations-baseline.json: a new
// uncited mention fails, and so does a baseline entry that no longer exists (remove it when the mention is fixed).
// A negative self-test runs first. Usage: node scripts/check-fb-citations.mjs [--write] (--write regenerates the baseline).
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { isMain } from './lib/is-main.mjs';

const BASELINE = 'docs/flow-09/fb-citations-baseline.json';
const NAME = 'Furniture Builder';
// Generated copies and working notes are not claim sources: the integrated draft is rebuilt from the stage documents,
// review and correction files quote findings, gaps and the research notes are not stage output.
const EXCLUDED = /^docs\/(flow-09\/(integrated-baseline-draft|review|corrections)|gaps|research\/)/;
const CITATION = new RegExp(
  [
    String.raw`[\w./-]+\.(?:md|mjs|ts|tsx|json|ya?ml|sql|sh|toml):\d+`, // file:line
    String.raw`\bPR #\d+`,
    String.raw`\brun \d{6,}`,
    String.raw`\b(?=[0-9a-f]*\d)(?=[0-9a-f]*[a-f])[0-9a-f]{7,40}\b`, // commit sha
    String.raw`\bFB ADR-\d+`,
    String.raw`\bFB \x60[^\x60]+\x60`, // FB `path`
    String.raw`\x60(?:docs|src|tests|tools|scripts|\.github)/[^\x60]+\x60`, // a path in backticks
    String.raw`\bER §`,
    String.raw`\bFB (?:CLAUDE|AGENTS)\.md`,
  ].join('|'),
);

const hash = (text) => createHash('sha1').update(text.trim()).digest('hex').slice(0, 10);

/** The text that must hold the citation: a table row alone, a list item with its continuation lines, or a paragraph. */
function unitOf(lines, i) {
  if (lines[i].trimStart().startsWith('|')) return lines[i];
  let from = i;
  let to = i;
  const item = /^\s*(?:[-*]|\d+\.)\s/;
  if (item.test(lines[i])) {
    while (
      to + 1 < lines.length &&
      lines[to + 1].trim() !== '' &&
      !item.test(lines[to + 1]) &&
      /^\s+/.test(lines[to + 1])
    )
      to += 1;
  } else {
    while (
      from > 0 &&
      lines[from - 1].trim() !== '' &&
      !lines[from - 1].trimStart().startsWith('|') &&
      !item.test(lines[from - 1])
    )
      from -= 1;
    while (
      to + 1 < lines.length &&
      lines[to + 1].trim() !== '' &&
      !lines[to + 1].trimStart().startsWith('|') &&
      !item.test(lines[to + 1])
    )
      to += 1;
  }
  return lines.slice(from, to + 1).join(' ');
}

/** Uncited mentions of a document: [{ file, line, key, text }]. */
export function uncited(file, text) {
  const lines = text.split('\n');
  const out = [];
  lines.forEach((line, i) => {
    if (!line.includes(NAME)) return;
    if (CITATION.test(unitOf(lines, i))) return;
    out.push({ file, line: i + 1, key: `${file}#${hash(line)}`, text: line.trim() });
  });
  return out;
}

export function sources() {
  return execFileSync('git', ['ls-files', 'docs/*.md'], { encoding: 'utf8' })
    .split('\n')
    .filter((f) => f && !EXCLUDED.test(f));
}

export function scan(read = (f) => readFileSync(f, 'utf8')) {
  const all = [];
  let mentions = 0;
  for (const file of sources()) {
    const text = read(file);
    mentions += text.split('\n').filter((l) => l.includes(NAME)).length;
    all.push(...uncited(file, text));
  }
  return { mentions, uncited: all };
}

/** New uncited mentions and stale baseline entries against the baseline keys. */
export function compare(found, baselineKeys) {
  const known = new Set(baselineKeys);
  const keys = new Set(found.map((f) => f.key));
  return {
    added: found.filter((f) => !known.has(f.key)),
    stale: baselineKeys.filter((k) => !keys.has(k)),
  };
}

export function selfTest() {
  const errors = [];
  const bad = uncited('docs/x.md', `Intro.\n\nFurniture Builder does this without telling where.\n`);
  if (bad.length !== 1) errors.push('self-test: an uncited mention was not found');
  for (const cited of [
    'Furniture Builder stores rows (FB ADR-016).',
    'Furniture Builder layout (`src/core`, `src/ui`).',
    'Furniture Builder runs it, see ci.yml:42.',
    'Furniture Builder merged in PR #12.',
    '| Same as Furniture Builder | FB `CLAUDE.md` |',
  ])
    if (uncited('docs/x.md', cited).length) errors.push(`self-test: a cited mention was flagged: ${cited}`);
  if (uncited('docs/x.md', '| Furniture Builder | no source |\n| other | FB ADR-001 |').length !== 1)
    errors.push('self-test: a table row took its citation from another row');
  if (uncited('docs/x.md', '- Furniture Builder does it\n- other item (FB ADR-002)').length !== 1)
    errors.push('self-test: a list item took its citation from another item');
  const { added, stale } = compare([{ key: 'a#1' }, { key: 'b#2' }], ['a#1', 'c#3']);
  if (added.length !== 1 || stale.length !== 1) errors.push('self-test: baseline comparison is wrong');
  return errors;
}

function main() {
  const errors = selfTest();
  if (errors.length) {
    console.error(errors.join('\n'));
    process.exit(1);
  }
  const { mentions, uncited: found } = scan();
  if (process.argv.includes('--write')) {
    writeFileSync(BASELINE, JSON.stringify({ note: header(), keys: found.map((f) => f.key).sort() }, null, 2) + '\n');
    console.log(`fb-citations: baseline written, ${found.length} of ${mentions} mentions uncited`);
    return;
  }
  const baseline = JSON.parse(readFileSync(BASELINE, 'utf8')).keys;
  const { added, stale } = compare(found, baseline);
  for (const f of added)
    console.error(`${f.file}:${f.line}: Furniture Builder mention without a citation: ${f.text.slice(0, 100)}`);
  for (const k of stale) console.error(`${BASELINE}: stale entry ${k} (the mention was cited or removed; run --write)`);
  if (added.length || stale.length) process.exit(1);
  console.log(
    `fb-citations: self-test pass; ${mentions} mentions in ${sources().length} stage documents, ${found.length} uncited and listed in the baseline (presence only; accuracy is not checked)`,
  );
}

const header = () =>
  'G-005: Furniture Builder mentions that had no citation form when the check was added. Fix one and run --write; a new uncited mention fails the check.';

if (isMain(import.meta.url)) main();
