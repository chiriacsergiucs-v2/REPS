#!/usr/bin/env node
// Checks the FLOW stage artifacts: required files, required headings, APF integrity, no placeholders,
// unique stable IDs per register. Exit 0 = pass.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { isProposal } from './lib/id-families.mjs';

const errors = [];
const read = (p) => (existsSync(p) ? readFileSync(p, 'utf8') : (errors.push(`missing file: ${p}`), ''));

const APF_SHA = '63961b0ac54fbd25ce88bdbaca8af4460b7886348793bc405aad4dd2a2305ea0';
const apf = existsSync('docs/apf/Reps-V1-APF.md') ? readFileSync('docs/apf/Reps-V1-APF.md') : null;
if (!apf) errors.push('missing file: docs/apf/Reps-V1-APF.md');
else if (createHash('sha256').update(apf).digest('hex') !== APF_SHA) errors.push('APF changed: sha256 mismatch');

const required = {
  'docs/apf/review.md': ['## Findings', '## Decisions'],
  'docs/flow-01/source-manifest.md': ['## Access limitations'],
  'docs/flow-01/gap-register.md': ['## Knowledge audit status'],
  'docs/flow-01/traceability-seed.md': [],
  'docs/flow-01/engineering-reference.md': [],
  'docs/flow-01/delivery-trace.md': [],
  'docs/flow-01/stage-report.md': ['## Inputs inspected', '## Gate A', '## Prerequisites for later stages'],
  // Every completed stage keeps its report (FLOW 09 RV5: deleting a report passed every check).
  ...Object.fromEntries(
    ['02', '03', '04', '05', '06', '07', '08', '09', '10'].map((n) => [
      `docs/flow-${n}/stage-report.md`,
      ['## Inputs inspected', '## Validation evidence', '## Readiness'],
    ]),
  ),
};
const GATES = {
  'docs/flow-04/stage-report.md': '## Gate B',
  'docs/flow-05/stage-report.md': '## Gate C',
  'docs/flow-07/stage-report.md': '## Gate D',
  'docs/flow-10/stage-report.md': '## Gate E',
};
for (const [f, g] of Object.entries(GATES)) required[f] = [...required[f], g];
for (const [file, heads] of Object.entries(required)) {
  const text = read(file);
  for (const h of heads) if (text && !text.includes(h)) errors.push(`${file}: missing heading "${h}"`);
  if (/\b(TODO|TBD|FIXME)\b(?![,)])|lorem ipsum/.test(text)) errors.push(`${file}: placeholder text`);
}

// Stable IDs are defined once (first column of a table row).
for (const [file, prefix] of [
  ['docs/apf/review.md', 'APF-R'],
  ['docs/apf/review.md', 'D-'],
  ['docs/flow-01/gap-register.md', 'GAP-'],
  ['docs/flow-01/source-manifest.md', 'SRC-'],
]) {
  const ids = [...read(file).matchAll(new RegExp(`^\\|\\s*(${prefix}\\d+)\\s*\\|`, 'gm'))].map((m) => m[1]);
  const dup = ids.filter((id, i) => ids.indexOf(id) !== i);
  if (ids.length === 0) errors.push(`${file}: no ${prefix} ids`);
  if (dup.length) errors.push(`${file}: duplicate ids ${[...new Set(dup)].join(', ')}`);
}

// Every GAP cited anywhere exists in the register.
const gaps = new Set([...read('docs/flow-01/gap-register.md').matchAll(/^\|\s*(GAP-\d+)/gm)].map((m) => m[1]));
for (const file of Object.keys(required)) {
  for (const m of read(file).matchAll(/GAP-\d+/g)) if (!gaps.has(m[0])) errors.push(`${file}: unknown ${m[0]}`);
}

// No unrendered double-brace template placeholder in any stage artifact (FLOW 09 RV4-019, RV5-008; WP-013). Fenced
// code and inline code are skipped (validators quote the pattern); the review passes are skipped because they quote
// the defect as a finding (as in check-refs.mjs). A negative self-test runs first.
const placeholders = (text) => {
  let fence = null;
  const found = [];
  text.split('\n').forEach((line, i) => {
    const f = line.match(/^\s*(`{3,}|~{3,})/);
    if (f) fence = fence === null ? f[1][0] : fence === f[1][0] ? null : fence;
    else if (fence === null)
      for (const m of line.replace(/`[^`]*`/g, '').matchAll(/\{\{[^{}\n]*\}\}/g)) found.push(`${i + 1}: ${m[0]}`);
  });
  return found;
};
if (placeholders('50 of {{TOTAL}} packages').length !== 1 || placeholders('`{{TOTAL}}`\n```\n{{X}}\n```').length !== 0)
  errors.push('self-test: the placeholder check does not separate prose from code');
const walkDocs = (d) =>
  readdirSync(d).flatMap((n) => {
    const p = join(d, n);
    return statSync(p).isDirectory() ? walkDocs(p) : /\.(md|json)$/.test(p) ? [p] : [];
  });
for (const file of walkDocs('docs').filter((f) => !isProposal(f)))
  for (const hit of placeholders(readFileSync(file, 'utf8'))) errors.push(`${file}:${hit} unrendered placeholder`);

if (errors.length) {
  console.error(errors.map((e) => `FAIL ${e}`).join('\n'));
  process.exit(1);
}
console.log('docs check: all pass');
