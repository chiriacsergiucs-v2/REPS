#!/usr/bin/env node
// FLOW 10: build the frozen scope manifest, revised plan and acceptance baseline from the owner's selection.
// Input: docs/flow-10/selection.json. Output: docs/flow-10/scope-manifest.json and scope-manifest.md.
// Usage: node scripts/build-scope.mjs [--check]
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { resolveScope } from './scope/resolver.mjs';

const read = (p) => readFileSync(p, 'utf8');
const sha = (p) => createHash('sha256').update(read(p)).digest('hex');
const SRC = {
  apf: 'docs/apf/Reps-V1-APF.md',
  baseline: 'docs/baseline/Reps-baseline.md',
  features: 'docs/flow-02/features.json',
  specs: 'docs/flow-03/functional-specs.md',
  decisions: 'docs/flow-03/decisions.md',
  tests: 'docs/flow-06/test-matrix.md',
  workPackages: 'docs/flow-07/work-packages.json',
};

const selection = JSON.parse(read('docs/flow-10/selection.json'));
const features = JSON.parse(read(SRC.features));
const wps = JSON.parse(read(SRC.workPackages));
const byId = Object.fromEntries(features.map((f) => [f.id, f]));

const r = resolveScope(features, selection.selected);
const fail = [];
if (r.unknown.length) fail.push(`unknown ids: ${r.unknown.join(', ')}`);
if (r.cycles.length) fail.push(`cycles: ${JSON.stringify(r.cycles)}`);
if (r.issues.length) fail.push(`issues: ${JSON.stringify(r.issues)}`);
if (!r.releasable) fail.push('closure is not releasable');
if (r.added.length && !selection.acceptAddedPrerequisites)
  fail.push(
    `closure adds unselected prerequisites (must be approved, APF: no silent additions): ${r.added.join(', ')}`,
  );
if (fail.length) {
  console.error(`scope: ${fail.join('; ')}`);
  process.exit(1);
}

// Clients that deliver the selected features: web alone until the C5 decision of 2026-12-16 (ADR-032).
const CLIENTS = ['web', 'android', 'ios'];
const clients = selection.clients ?? ['web'];
const badClients = clients.filter((c) => !CLIENTS.includes(c));
if (badClients.length || !clients.includes('web')) {
  console.error(`scope: clients must be web plus any of android, ios; got ${JSON.stringify(clients)}`);
  process.exit(1);
}
const clientAdditions = (selection.additions ?? []).filter((a) => a.clients);
const caveats = selection.caveats ?? [];
const lowConfidence = selection.selected.filter((id) => byId[id]?.confidence === 'low').sort();

const inScope = new Set(r.closure);
// A package is in scope when it serves a selected feature or no feature (cross-cutting); others are kept, marked out.
const wpIn = wps.filter((p) => !p.featureIds.length || p.featureIds.some((id) => inScope.has(id)));
const wpOut = wps.filter((p) => !wpIn.includes(p)).map((p) => p.id);
const wpInIds = new Set(wpIn.map((p) => p.id));
for (const p of wpIn)
  for (const d of p.dependsOn) if (!wpInIds.has(d)) fail.push(`${p.id} depends on out-of-scope ${d}`);

// Topological order by phase, then id (Kahn).
const indeg = Object.fromEntries(wpIn.map((p) => [p.id, p.dependsOn.filter((d) => wpInIds.has(d)).length]));
const order = [];
const ready = () =>
  wpIn
    .filter((p) => indeg[p.id] === 0 && !order.includes(p.id))
    .sort((a, b) => a.phase - b.phase || a.id.localeCompare(b.id));
while (order.length < wpIn.length) {
  const next = ready()[0];
  if (!next) {
    fail.push('work-package cycle');
    break;
  }
  order.push(next.id);
  for (const p of wpIn) if (p.dependsOn.includes(next.id)) indeg[p.id]--;
}
if (fail.length) {
  console.error(`scope: ${fail.join('; ')}`);
  process.exit(1);
}

// Acceptance baseline: the ACs of each selected feature, and the tests of the in-scope packages.
const specs = read(SRC.specs);
const acs = {};
for (const id of r.closure) {
  const tag = id.replace('-', '');
  const definition = new RegExp(`^\\s*[-*]\\s+\\**(AC-${tag}-\\d{2})\\**:`, 'gm');
  acs[id] = [...new Set([...specs.matchAll(definition)].map((match) => match[1]))].sort();
}
const tests = [...new Set(wpIn.flatMap((p) => p.tests))].sort();
const blockers = {};
for (const p of wpIn) for (const b of p.blockedBy ?? []) (blockers[b] ??= []).push(p.id);

const manifest = {
  flow: 10,
  approvedBy: selection.approvedBy,
  approvedOn: selection.approvedOn,
  approvalText: selection.approvalText,
  frozenSources: Object.fromEntries(Object.entries(SRC).map(([k, p]) => [k, { path: p, sha256: sha(p) }])),
  selected: [...selection.selected].sort(),
  clients,
  clientAdditions: clientAdditions.map((a) => ({
    clients: a.clients,
    approvedOn: a.approvedOn,
    changeClass: a.changeClass,
    adr: a.adr,
  })),
  closure: r.closure,
  addedPrerequisites: r.added,
  workPackages: { inScope: order, outOfScope: wpOut },
  acceptance: { criteria: acs, criteriaCount: Object.values(acs).flat().length, tests, testCount: tests.length },
  blockers: Object.fromEntries(Object.entries(blockers).sort()),
  unblocked: order.filter((id) => !(wpIn.find((p) => p.id === id).blockedBy ?? []).length),
};
const json = JSON.stringify(manifest, null, 2) + '\n';

const rows = r.closure
  .map((id) => `| ${id} | ${byId[id].name} | ${byId[id].domain} | ${byId[id].classification} | ${acs[id].length} |`)
  .join('\n');
const phaseRows = [...new Set(wpIn.map((p) => p.phase))]
  .sort((a, b) => a - b)
  .map((ph) => `| ${ph} | ${order.filter((id) => wpIn.find((p) => p.id === id).phase === ph).join(', ')} |`)
  .join('\n');
const blockRows = Object.entries(manifest.blockers)
  .map(([b, ids]) => `| ${b} | ${ids.length} | ${ids.join(', ')} |`)
  .join('\n');
const md = `# FLOW 10 — Scope manifest, revised plan and acceptance baseline

Generated by \`node scripts/build-scope.mjs\` from \`docs/flow-10/selection.json\`. Do not edit by hand; CI fails
when it is stale. The JSON twin is \`docs/flow-10/scope-manifest.json\`.

## Approval

- Approved by: ${manifest.approvedBy}, ${manifest.approvedOn}.
- Owner's words: "${manifest.approvalText}".
- Selected: ${manifest.selected.length} features. Closure: ${r.closure.length}. Prerequisites added by the closure:
  ${r.added.length ? r.added.join(', ') : 'none'}. Cycles: none. Ineligible items: none.

## Clients

${manifest.clients.join(', ')}. The ${manifest.selected.length} selected features are delivered on every listed client, except
the gaps listed in \`planning/test-gaps.md\`.${
  clientAdditions.length
    ? `

${clientAdditions
  .map((a) => `- ${a.clients.join(', ')}: added by ${a.changeClass} on ${a.approvedOn} (${a.adr}).`)
  .join('\n')}`
    : ''
}

## Frozen source revision

| Source | Path | sha256 |
| --- | --- | --- |
${Object.entries(manifest.frozenSources)
  .map(([k, v]) => `| ${k} | \`${v.path}\` | \`${v.sha256.slice(0, 16)}\` |`)
  .join('\n')}

A change to any frozen source after this point goes through impact analysis
(\`docs/flow-07/change-management.md\` §7, baseline change after the scope freeze) and a new selection run.

## Scope

| Feature | Name | Domain | Classification | ACs |
| --- | --- | --- | --- | --- |
${rows}

## Revised plan

${order.length} work packages in scope, ${wpOut.length} out of scope${wpOut.length ? ` (${wpOut.join(', ')}; kept, never deleted)` : ''}.
Implementation order (dependencies first, then phase, then id):

${order.join(' → ')}

| Phase | Packages (in order) |
| --- | --- |
${phaseRows}

${manifest.unblocked.length} packages have no direct owner blocker; each still waits for the packages it depends on.

## Blockers on in-scope packages

| Blocker | Packages | Ids |
| --- | --- | --- |
${blockRows}

## Acceptance baseline

${manifest.acceptance.criteriaCount} acceptance criteria across ${r.closure.length} features (per-feature list in the
JSON) and ${manifest.acceptance.testCount} tests (${tests[0]}…${tests[tests.length - 1]}), frozen with the sources above.
A release is accepted when every listed AC holds and every listed test passes on the release commit.
${(() => {
  const noAc = Object.entries(manifest.acceptance.criteria)
    .filter(([, list]) => list.length === 0)
    .map(([id]) => id);
  return noAc.length
    ? `
## Caveats

- ${noAc.length} of ${manifest.selected.length} selected features list no acceptance criteria yet (${noAc.join(', ')}). A feature with no AC cannot fail the release check: the count above does not cover it until its criteria are written.${
        lowConfidence.length
          ? `\n- ${lowConfidence.length} selected features carry confidence low in the feature register (${lowConfidence.join(', ')}): treat their scope text as provisional.`
          : ''
      }${caveats.map((c) => `\n- ${c.features.join(', ')}: ${c.text}`).join('')}
`
    : '';
})()}`;

const outs = [
  ['docs/flow-10/scope-manifest.json', json],
  ['docs/flow-10/scope-manifest.md', md],
];
if (process.argv.includes('--check')) {
  const stale = outs.filter(([p, c]) => !existsSync(p) || read(p) !== c).map(([p]) => p);
  if (stale.length) {
    console.error(`scope: stale ${stale.join(', ')}; run node scripts/build-scope.mjs`);
    process.exit(1);
  }
  console.log('scope: up to date');
} else {
  for (const [p, c] of outs) writeFileSync(p, c);
  console.log(
    `scope: ${r.closure.length} features, ${order.length} packages, ${manifest.acceptance.criteriaCount} ACs, ${tests.length} tests`,
  );
}
