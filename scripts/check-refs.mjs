#!/usr/bin/env node
// Cross-reference check over docs/: every cited stable ID resolves to a definition.
// A definition is an ID at the start of a table row (`| ID |`), of a list item (`- ID:`), or in a heading.
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { FAMILIES, defRe, isScanned } from './lib/id-families.mjs';

const walk = (d) =>
  readdirSync(d).flatMap((n) => {
    const p = join(d, n);
    return statSync(p).isDirectory() ? walk(p) : p.endsWith('.md') || p.endsWith('.json') ? [p] : [];
  });
// The scanned files, the families and the definition positions are shared (scripts/lib/id-families.mjs, Task 814).
const files = walk('docs').filter(isScanned);
const text = Object.fromEntries(files.map((f) => [f, readFileSync(f, 'utf8')]));

const defined = {};
for (const [fam, re] of Object.entries(FAMILIES)) {
  defined[fam] = new Set();
  for (const t of Object.values(text)) for (const m of t.matchAll(defRe(re))) defined[fam].add(m[1]);
}
// ADRs are defined by their files, in docs/adr (pending, in progress) and docs/adr-done (merged); D-731.
defined.ADR = new Set(
  ['docs/adr', 'docs/adr-done']
    .flatMap((d) => readdirSync(d))
    .map((n) => n.match(/^ADR-0\d{2}/)?.[0])
    .filter(Boolean),
);
// Features are defined in features.json.
const fj = 'docs/flow-02/features.json';
defined.F = new Set(existsSync(fj) ? JSON.parse(readFileSync(fj, 'utf8')).map((f) => f.id) : []);

const allow = new Set(
  Object.keys(JSON.parse(readFileSync('scripts/refs-allow.json', 'utf8'))).filter((k) => !k.startsWith('_')),
);
// Furniture Builder's own ADR numbers appear in the reference documents about it.
const FOREIGN_ADR = new Set(['docs/flow-01/engineering-reference.md', 'docs/flow-01/delivery-trace.md']);
const errors = [];
// Baseline citations [B:n] and [B:n-m] must point inside the baseline.
const baselineLines = readFileSync('docs/baseline/Reps-baseline.md', 'utf8').split('\n').length;
for (const [file, t] of Object.entries(text))
  for (const m of t.matchAll(/\[B:(\d+)(?:[-–](\d+))?\]/g)) {
    const a = Number(m[1]),
      b = Number(m[2] ?? m[1]);
    if (a < 1 || b > baselineLines || b < a)
      errors.push(`${file}: citation ${m[0]} outside the baseline (1-${baselineLines})`);
  }
// G ids are checked by check-ledgers.mjs, which knows the Furniture Builder gap ids cited in the reference documents.
const CHECKED = {
  ...Object.fromEntries(Object.entries(FAMILIES).filter(([fam]) => fam !== 'G')),
  ADR: /\bADR-0\d{2}\b/g,
  F: /\bF-\d{3}\b/g,
};
for (const [fam, re] of Object.entries(CHECKED)) {
  // Every stage is produced, so a family with no definition means a parser or format change lost them (Task 814).
  if (defined[fam].size === 0) {
    errors.push(`no ${fam} definition found: every ${fam} reference would go unchecked`);
    continue;
  }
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
