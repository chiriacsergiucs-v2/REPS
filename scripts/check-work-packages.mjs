#!/usr/bin/env node
// Validates docs/flow-07/work-packages.json (D-702, QG-24; WP-013): schema keys, unique ids, dependsOn ids exist, no
// self-dependency, acyclic, no dependency on a later phase, eligible-feature and acceptance coverage, cited contract,
// risk, OPEN, ADR, D and blocker ids, and the totals in work-packages.md and roadmap.md. Seeded from the FLOW 07
// validator embedded in docs/flow-07/stage-report.md (FLOW 09 RV5-007). Test assignment is checked by
// check-coverage.mjs. A negative self-test runs first: corrupted in-memory copies of the real data must fail.
// Since the planning freeze (D-728) work-packages.json, work-packages.md and roadmap.md are frozen, so a feature or an
// acceptance id added later is covered by the planning store instead: an epic whose `feature` is the id and that has at
// least one task not dropped, or a task whose `needs.acceptance` lists the id (owner answer to Question 765,
// 2026-12-18; docs/flow-07/change-management.md section 5). The totals of the frozen files count only what the frozen
// packages cover.
import { readFileSync, readdirSync } from 'node:fs';
import { isMain } from './lib/is-main.mjs';

const read = (p) => readFileSync(p, 'utf8');
const KEYS = [
  'id',
  'phase',
  'featureIds',
  'objective',
  'justification',
  'dependsOn',
  'decisions',
  'boundaries',
  'expectedModules',
  'contracts',
  'tests',
  'acceptance',
  'evidence',
  'risks',
  'rollback',
  'docs',
  'parallelizable',
  'size',
  'blockedBy',
];
const ELIGIBLE = ['foundational', 'v1-standalone', 'v1-prereq'];

export function load() {
  return {
    wps: JSON.parse(read('docs/flow-07/work-packages.json')),
    md: read('docs/flow-07/work-packages.md'),
    roadmap: read('docs/flow-07/roadmap.md'),
    features: JSON.parse(read('docs/flow-02/features.json')),
    specs: read('docs/flow-03/functional-specs.md'),
    screens: read('docs/flow-05/screens.md'),
    contracts: read('docs/flow-04/contracts.md'),
    risks: read('docs/flow-06/risk-register.md'),
    planning: {
      epics: JSON.parse(read('planning/epics.json')).epics,
      tasks: JSON.parse(read('planning/tasks.json')).tasks,
    },
    decisionText: [
      'docs/flow-03/decisions.md',
      'docs/flow-04/data-model.md',
      'docs/flow-06/stage-report.md',
      'docs/flow-07/operating-model.md',
      'docs/apf/review.md',
    ]
      .map(read)
      .join('\n'),
    adrs: ['docs/adr', 'docs/adr-done']
      .flatMap((dir) => readdirSync(dir))
      .map((n) => n.match(/^ADR-0\d{2}/)?.[0])
      .filter(Boolean),
  };
}

export function analyze(d) {
  const errors = [];
  const wps = d.wps;
  if (!Array.isArray(wps)) return { errors: ['work-packages.json is not an array'], summary: '' };
  const ids = wps.map((w) => w.id);
  for (const w of wps) {
    if (!/^WP-\d{3}$/.test(w.id)) errors.push(`bad id ${w.id}`);
    if (JSON.stringify(Object.keys(w)) !== JSON.stringify(KEYS)) errors.push(`${w.id}: keys differ from the schema`);
    if (!['S', 'M', 'L'].includes(w.size)) errors.push(`${w.id}: size ${w.size}`);
    if (!Number.isInteger(w.phase) || w.phase < 0 || w.phase > 6) errors.push(`${w.id}: phase ${w.phase}`);
  }
  const dup = ids.filter((id, i) => ids.indexOf(id) !== i);
  if (dup.length) errors.push(`duplicate ids ${[...new Set(dup)].join(', ')}`);
  const byId = Object.fromEntries(wps.map((w) => [w.id, w]));
  for (const w of wps)
    for (const dep of w.dependsOn ?? []) {
      if (!byId[dep]) errors.push(`${w.id} depends on unknown ${dep}`);
      else if (dep === w.id) errors.push(`${w.id} depends on itself`);
      else if (byId[dep].phase > w.phase)
        errors.push(`${w.id} (phase ${w.phase}) depends on later ${dep} (phase ${byId[dep].phase})`);
    }
  const colour = {};
  const visit = (id, path) => {
    if (colour[id] === 1) return errors.push(`cycle: ${[...path.slice(path.indexOf(id)), id].join(' → ')}`);
    if (colour[id] === 2 || !byId[id]) return;
    colour[id] = 1;
    for (const dep of byId[id].dependsOn ?? []) visit(dep, [...path, id]);
    colour[id] = 2;
  };
  for (const id of ids) visit(id, []);

  // Features and acceptance ids.
  const eligible = d.features.filter((f) => ELIGIBLE.includes(f.classification)).map((f) => f.id);
  const wpCovered = new Set(wps.flatMap((w) => w.featureIds));
  const known = new Set(d.features.map((f) => f.id));
  const planTasks = (d.planning?.tasks ?? []).filter((t) => t.status !== 'dropped');
  const planCovered = new Set(
    (d.planning?.epics ?? [])
      .filter((e) => e.feature && planTasks.some((t) => t.epic === e.number))
      .map((e) => e.feature),
  );
  const covered = new Set([...wpCovered, ...planCovered]);
  for (const f of eligible)
    if (!covered.has(f)) errors.push(`eligible ${f} is in no package and no planning epic with tasks`);
  for (const f of covered) if (!known.has(f)) errors.push(`unknown feature ${f}`);
  for (const f of wpCovered) if (known.has(f) && !eligible.includes(f)) errors.push(`non-eligible ${f} in a package`);
  // Features covered only by the planning store are outside the frozen totals.
  const planOnly = new Set(eligible.filter((f) => !wpCovered.has(f) && planCovered.has(f)));
  const frozenEligible = eligible.filter((f) => !planOnly.has(f));
  const acs = new Set([...d.specs.matchAll(/^\s*- (AC-F\d{3}-\d{2}):/gm)].map((m) => m[1]));
  const uiacs = new Set([...d.screens.matchAll(/^\s*- (UIAC-SCR\d{3}-\d{2}): (?!\*\*Retired)/gm)].map((m) => m[1]));
  const retiredUi = [...d.screens.matchAll(/^\s*- (UIAC-SCR\d{3}-\d{2}): \*\*Retired/gm)].map((m) => m[1]);
  const wpAcc = new Set(wps.flatMap((w) => w.acceptance));
  const planAcc = new Set(
    planTasks.flatMap((t) => t.needs?.acceptance ?? []).filter((a) => /^(AC-F\d{3}|UIAC-SCR\d{3})-\d{2}$/.test(a)),
  );
  const acc = new Set([...wpAcc, ...planAcc]);
  for (const a of acs) if (!acc.has(a)) errors.push(`${a} is in no acceptance list`);
  for (const u of uiacs) if (!acc.has(u)) errors.push(`${u} is in no acceptance list`);
  for (const u of retiredUi) if (acc.has(u)) errors.push(`retired ${u} is assigned`);
  for (const a of wpAcc)
    if (!acs.has(a) && !uiacs.has(a) && !retiredUi.includes(a)) errors.push(`undefined acceptance id ${a}`);
  for (const a of planAcc)
    if (!acs.has(a) && !uiacs.has(a)) errors.push(`planning task cites undefined or retired acceptance id ${a}`);
  // Acceptance ids covered only by the planning store are outside the frozen totals.
  const frozenAcs = [...acs].filter((a) => wpAcc.has(a) || !planAcc.has(a));
  const frozenUiacs = [...uiacs].filter((u) => wpAcc.has(u) || !planAcc.has(u));

  // Cited ids.
  const cdefs = Object.fromEntries(
    [...d.contracts.matchAll(/^\| (C-[A-Z]+-\d{2}) \| `([^|]+)` \|/gm)].map((m) => [m[1], m[2].replace(/`/g, '')]),
  );
  for (const w of wps)
    for (const c of w.contracts) {
      const m = c.match(/^(C-[A-Z]+-\d{2}) (.+)$/);
      if (m ? cdefs[m[1]] !== m[2] : !/^Shared kernel/.test(c))
        errors.push(`${w.id}: contract "${c}" does not match contracts.md`);
    }
  const rdefs = new Set([...d.risks.matchAll(/^\| (RISK-\d{3}) \|/gm)].map((m) => m[1]));
  for (const w of wps) for (const r of w.risks) if (!rdefs.has(r)) errors.push(`${w.id}: unknown ${r}`);
  for (const w of wps)
    for (const x of [...w.decisions, ...w.blockedBy]) {
      if (/^(OPEN|D)-\d{3}$/.test(x) && !new RegExp(`^\\| ${x} \\|`, 'm').test(d.decisionText))
        errors.push(`${w.id}: ${x} is not defined in a decision table`);
      if (/^ADR-/.test(x) && !d.adrs.includes(x)) errors.push(`${w.id}: unknown ${x}`);
    }
  const oaDefs = new Set([...d.roadmap.matchAll(/^\| (OA-\d+) \|/gm)].map((m) => m[1]));
  for (const w of wps)
    for (const b of w.blockedBy)
      if (!/^(OD-[1-5]|OPEN-\d{3}|GAP-004)$/.test(b) && !oaDefs.has(b))
        errors.push(`${w.id}: blocker ${b} is not OD, OPEN, GAP-004 or a roadmap OA`);

  // Totals in work-packages.md and roadmap.md.
  const count = (f) => wps.reduce((n, w) => n + f(w), 0);
  const byPhase = [0, 1, 2, 3, 4, 5, 6].map((p) => wps.filter((w) => w.phase === p).length);
  const bySize = ['S', 'M', 'L'].map((s) => wps.filter((w) => w.size === s).length);
  const edges = count((w) => w.dependsOn.length);
  const blocked = count((w) => (w.blockedBy.length ? 1 : 0));
  const parallel = count((w) => (w.parallelizable ? 1 : 0));
  const tests = new Set(wps.flatMap((w) => w.tests)).size;
  const acsAssigned = frozenAcs.filter((a) => wpAcc.has(a)).length;
  const uiAssigned = frozenUiacs.filter((u) => wpAcc.has(u)).length;
  const want = [
    ['Packages', /Packages: (\d+)/, [wps.length]],
    ['By phase', /By phase: 0: (\d+), 1: (\d+), 2: (\d+), 3: (\d+), 4: (\d+), 5: (\d+), 6: (\d+)/, byPhase],
    ['Sizes', /Sizes: S (\d+), M (\d+), L (\d+)/, bySize],
    [
      'Eligible features covered',
      /Eligible features covered: (\d+) of (\d+)/,
      [frozenEligible.filter((f) => wpCovered.has(f)).length, frozenEligible.length],
    ],
    [
      'Acceptance ids assigned',
      /Acceptance ids assigned: (\d+) FLOW 03 acceptance criteria \(of (\d+)\) and (\d+) UI criteria \(of (\d+) live/,
      [acsAssigned, frozenAcs.length, uiAssigned, frozenUiacs.length],
    ],
    ['Test assignments', /Test assignments: (\d+) distinct tests/, [tests]],
    [
      'Dependency edges',
      /Dependency edges: (\d+); packages with a direct blocker: (\d+); parallelizable: (\d+)/,
      [edges, blocked, parallel],
    ],
  ];
  for (const [name, re, values] of want) {
    const m = d.md.match(re);
    if (!m) errors.push(`work-packages.md: no "${name}" total`);
    else if (m.slice(1).map(Number).join() !== values.join())
      errors.push(`work-packages.md "${name}" says ${m.slice(1).join(', ')}; JSON gives ${values.join(', ')}`);
  }
  const mdIds = [...new Set([...d.md.matchAll(/^\| (WP-\d{3}) \|/gm)].map((m) => m[1]))].sort();
  if (mdIds.join() !== [...ids].sort().join())
    errors.push(`work-packages.md register lists ${mdIds.length} ids; JSON has ${ids.length}`);
  for (const id of ids)
    if (!new RegExp(`^#### ${id} `, 'm').test(d.md)) errors.push(`work-packages.md has no section for ${id}`);
  const rp = d.roadmap.match(/(\d+) packages, (\d+) dependency edges/);
  if (!rp || +rp[1] !== wps.length || +rp[2] !== edges)
    errors.push(`roadmap.md says ${rp?.[0]}; JSON gives ${wps.length} packages, ${edges} dependency edges`);

  const summary = `${wps.length} packages, ${edges} edges, acyclic, no later-phase dependency; ${eligible.length} eligible features (${planOnly.size} by planning epics), ${acs.size} ACs and ${uiacs.size} live UIACs covered; md and roadmap totals agree`;
  return { errors, summary };
}

/** An eligible feature that only a planning epic covers, or undefined. */
function planOnlyFeature(real) {
  const eligible = new Set(real.features.filter((f) => ELIGIBLE.includes(f.classification)).map((f) => f.id));
  return real.planning.epics.find(
    (e) => e.feature && eligible.has(e.feature) && !real.wps.some((w) => w.featureIds.includes(e.feature)),
  );
}

/** The number of injected defects the self-test runs on these data. */
export function selfTestCount(real) {
  return planOnlyFeature(real) ? 7 : 6;
}

export function selfTest(real) {
  const clone = () => ({ ...real, wps: structuredClone(real.wps), planning: structuredClone(real.planning) });
  const cases = [];
  const c1 = clone();
  c1.wps[1].id = c1.wps[0].id;
  cases.push(['a duplicate id', c1, 'duplicate ids']);
  const c2 = clone();
  const a = c2.wps.find((w) => w.dependsOn.length);
  c2.wps.find((w) => w.id === a.dependsOn[0]).dependsOn.push(a.id);
  cases.push(['a cycle', c2, 'cycle']);
  const c3 = clone();
  c3.wps[0].dependsOn.push(c3.wps[c3.wps.length - 1].id);
  cases.push(['a dependency on a later phase', c3, 'depends on later']);
  const c4 = clone();
  c4.wps[0].dependsOn.push('WP-999');
  cases.push(['an unknown dependency', c4, 'unknown WP-999']);
  const c5 = clone();
  c5.wps.pop();
  cases.push(['md totals that no longer match', c5, 'work-packages.md "Packages"']);
  // A planning epic covers a feature only while it has a task that is not dropped.
  const planFeature = planOnlyFeature(real);
  if (planFeature) {
    const c6 = clone();
    for (const t of c6.planning.tasks) if (t.epic === planFeature.number) t.status = 'dropped';
    cases.push(['a planning epic with only dropped tasks', c6, `eligible ${planFeature.feature} is in no package`]);
  }
  const c7 = clone();
  c7.planning.tasks[0].needs.acceptance = [...c7.planning.tasks[0].needs.acceptance, 'AC-F999-99'];
  cases.push(['a planning task citing an undefined acceptance id', c7, 'planning task cites undefined']);
  const problems = [];
  for (const [name, data, needle] of cases)
    if (!analyze(data).errors.some((e) => e.includes(needle))) problems.push(`self-test did not catch ${name}`);
  return problems;
}

if (isMain(import.meta.url)) {
  const real = load();
  const all = [...selfTest(real).map((p) => `self-test: ${p}`), ...analyze(real).errors];
  if (all.length) {
    console.error(all.map((e) => `FAIL ${e}`).join('\n'));
    process.exit(1);
  }
  const caught = selfTestCount(real);
  console.log(`work packages: self-test passed (${caught} injected defects caught); ${analyze(real).summary}`);
}
