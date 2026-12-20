#!/usr/bin/env node
// Validates docs/flow-02/features.json: schema essentials, weighted-score arithmetic, coverage rule,
// dependency ids, acyclic dependency graph, and that feature-register.md totals match the JSON.
import { existsSync, readFileSync } from 'node:fs';

const errors = [];
const file = 'docs/flow-02/features.json';
const features = JSON.parse(readFileSync(file, 'utf8'));
const W = {
  value: 0.25,
  setup: 0.2,
  standalone: 0.15,
  independence: 0.1,
  feasibility: 0.1,
  reliability: 0.1,
  opsBurden: 0.05,
  extensibility: 0.05,
};
const method = existsSync('docs/flow-02/eligibility-method.md')
  ? readFileSync('docs/flow-02/eligibility-method.md', 'utf8')
  : '';
const CLASSES = ['foundational', 'v1-standalone', 'v1-prereq', 'conditional', 'deferred', 'blocked'];
const ids = new Set();

for (const f of features) {
  if (!/^F-\d{3}$/.test(f.id)) errors.push(`bad id ${f.id}`);
  if (ids.has(f.id)) errors.push(`duplicate id ${f.id}`);
  ids.add(f.id);
  if (!CLASSES.includes(f.classification)) errors.push(`${f.id}: bad classification ${f.classification}`);
  if (!f.sources?.length) errors.push(`${f.id}: no sources`);
  if (!f.classificationReason) errors.push(`${f.id}: no classification reason`);
  let sum = 0,
    cov = 0;
  for (const [k, w] of Object.entries(W)) {
    const r = f.scores?.[k];
    if (r === null || r === undefined) continue;
    if (typeof r !== 'number' || r < 0 || r > 10) errors.push(`${f.id}: rating ${k}=${r} out of range`);
    sum += (w * 100 * r) / 10;
    cov += w;
  }
  cov = Math.round(cov * 100) / 100;
  if (Math.abs((f.scoreCoverage ?? -1) - cov) > 0.011) errors.push(`${f.id}: coverage ${f.scoreCoverage} ≠ ${cov}`);
  const expected = cov < 0.6 ? null : Math.round(sum * 10) / 10;
  if (expected === null ? f.weightedScore !== null : Math.abs((f.weightedScore ?? -999) - expected) > 0.05)
    errors.push(`${f.id}: weightedScore ${f.weightedScore} ≠ ${expected}`);
}
if (/recalibrat/i.test(method) && /weights? (changed|adjusted) to/i.test(method))
  errors.push('method says weights changed: update W in check-features.mjs');

for (const f of features)
  for (const d of f.dependsOn ?? []) if (!ids.has(d)) errors.push(`${f.id}: unknown dependency ${d}`);

// Cycle detection (DFS, three colours).
const byId = Object.fromEntries(features.map((f) => [f.id, f]));
const colour = {};
const visit = (id, path) => {
  if (colour[id] === 1) return errors.push(`cycle: ${[...path, id].join(' → ')}`);
  if (colour[id] === 2) return;
  colour[id] = 1;
  for (const d of byId[id]?.dependsOn ?? []) visit(d, [...path, id]);
  colour[id] = 2;
};
for (const f of features) visit(f.id, []);

// Register totals agree with the JSON.
const reg = existsSync('docs/flow-02/feature-register.md')
  ? readFileSync('docs/flow-02/feature-register.md', 'utf8')
  : '';
if (!reg) errors.push('missing feature-register.md');
for (const c of CLASSES) {
  const n = features.filter((f) => f.classification === c).length;
  const m = reg.match(new RegExp(`^\\|\\s*\`?${c}\`?\\s*\\|\\s*(\\d+)\\s*\\|\\s*$`, 'm'));
  if (!m) errors.push(`register has no totals row for ${c}`);
  else if (Number(m[1]) !== n) errors.push(`register total for ${c} = ${m[1]}, JSON = ${n}`);
}
for (const f of features) if (reg && !reg.includes(f.id)) errors.push(`register misses ${f.id}`);

if (errors.length) {
  console.error(errors.map((e) => `FAIL ${e}`).join('\n'));
  process.exit(1);
}
console.log(`features: ${features.length} valid, scores and graph consistent`);
