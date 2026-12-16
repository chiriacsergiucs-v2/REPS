#!/usr/bin/env node
// Cross-reference check over docs/: every cited stable ID resolves to a definition.
// A definition is an ID at the start of a table row (`| ID |`), of a list item (`- ID:`), or in a heading.
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const walk = (d) =>
  readdirSync(d).flatMap((n) => {
    const p = join(d, n);
    return statSync(p).isDirectory() ? walk(p) : p.endsWith('.md') || p.endsWith('.json') ? [p] : [];
  });
// Review passes propose new IDs by design (FLOW 09); the integrated documents are checked instead.
const files = walk('docs').filter(
  (f) =>
    !f.startsWith('docs/baseline/') &&
    !f.startsWith('docs/apf/Ritm-V1-APF') &&
    !f.startsWith('docs/flow-09/review-pass-') &&
    f !== 'docs/flow-09/integrated-baseline-draft.md',
);
const text = Object.fromEntries(files.map((f) => [f, readFileSync(f, 'utf8')]));

// Families checked: prefix → regex. Families with no definitions yet are skipped (stage not produced).
const FAMILIES = {
  AC: /AC-F\d{3}-\d{2}/g,
  BR: /BR-\d{3}/g,
  TV: /TV-\d{3}/g,
  OPEN: /OPEN-\d{3}/g,
  SCR: /SCR-\d{3}/g,
  UIAC: /UIAC-SCR\d{3}-\d{2}/g,
  CMP: /CMP-\d{3}/g,
  T: /\bT-\d{3}\b/g,
  TH: /TH-\d{3}/g,
  QG: /QG-\d{2}/g,
  RISK: /RISK-\d{3}/g,
  WP: /WP-\d{3}/g,
  D: /\bD-\d{3}\b/g,
  KA: /KA-\d{3}/g,
  LEG: /LEG-\d{2}/g,
  GAP: /GAP-\d{3}/g,
  OD: /\bOD-\d\b/g,
};
const defined = {};
const defRe = (re) =>
  new RegExp(
    `(?:^\\|\\s*\\**|^\\s*[-*]\\s+\\**|\\*\\*(?=[A-Z]+-[A-Z0-9-]+ [A-Z][a-zA-Z]+\\*\\*)|^(?=[A-Z]+-[A-Z0-9-]+ is not assigned)|^#+\\s+.*?)(${re.source})`,
    'gm',
  );
for (const [fam, re] of Object.entries(FAMILIES)) {
  defined[fam] = new Set();
  for (const t of Object.values(text)) for (const m of t.matchAll(defRe(re))) defined[fam].add(m[1]);
}
// ADRs are defined by their files, in docs/adr (pending, in progress) and docs/adr-done (merged); D-731.
FAMILIES.ADR = /\bADR-0\d{2}\b/g;
defined.ADR = new Set(
  ['docs/adr', 'docs/adr-done']
    .flatMap((d) => readdirSync(d))
    .map((n) => n.match(/^ADR-0\d{2}/)?.[0])
    .filter(Boolean),
);
// Features are defined in features.json.
const fj = 'docs/flow-02/features.json';
defined.F = new Set(existsSync(fj) ? JSON.parse(readFileSync(fj, 'utf8')).map((f) => f.id) : []);
FAMILIES.F = /\bF-\d{3}\b/g;

const allow = new Set(
  Object.keys(JSON.parse(readFileSync('scripts/refs-allow.json', 'utf8'))).filter((k) => !k.startsWith('_')),
);
// Furniture Builder's own ADR numbers appear in the reference documents about it.
const FOREIGN_ADR = new Set(['docs/flow-01/engineering-reference.md', 'docs/flow-01/delivery-trace.md']);
const errors = [];
// Baseline citations [B:n] and [B:n-m] must point inside the baseline.
const baselineLines = readFileSync('docs/baseline/Ritm-baseline.md', 'utf8').split('\n').length;
for (const [file, t] of Object.entries(text))
  for (const m of t.matchAll(/\[B:(\d+)(?:[-–](\d+))?\]/g)) {
    const a = Number(m[1]),
      b = Number(m[2] ?? m[1]);
    if (a < 1 || b > baselineLines || b < a)
      errors.push(`${file}: citation ${m[0]} outside the baseline (1-${baselineLines})`);
  }
for (const [fam, re] of Object.entries(FAMILIES)) {
  if (defined[fam].size === 0) continue;
  for (const [file, t] of Object.entries(text)) {
    if (fam === 'ADR' && FOREIGN_ADR.has(file)) continue;
    const missing = new Set(
      [...t.matchAll(re)].map((m) => m[0]).filter((id) => !defined[fam].has(id) && !allow.has(id)),
    );
    if (missing.size)
      errors.push(
        `${file}: undefined ${fam} ${[...missing].slice(0, 8).join(', ')}${missing.size > 8 ? ` (+${missing.size - 8})` : ''}`,
      );
  }
}
const summary = Object.entries(defined)
  .map(([k, v]) => `${k}=${v.size}`)
  .join(' ');
if (errors.length) {
  console.error(errors.map((e) => `FAIL ${e}`).join('\n'));
  console.error(`defined: ${summary}`);
  process.exit(1);
}
console.log(`refs: all resolve (${summary})`);
