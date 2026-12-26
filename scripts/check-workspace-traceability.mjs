#!/usr/bin/env node
// Workspace-only documentation integrity. Does not authorize implementation or certify test execution.
// A negative self-test of the PT→WP source-revision check (G-127) runs first.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { MAPPING_PATH, planTaskIds, validateMapping } from '../docs/research/dashboard/workspace/model/mapping.mjs';
import {
  MILESTONE_EVIDENCE_PATH,
  planMilestoneGates,
  validateMilestoneEvidence,
} from '../docs/research/dashboard/workspace/model/milestone-evidence.mjs';
import { isMain } from './lib/is-main.mjs';

// Pin the owner-preserved records from main 3d4ea9df; update only through reviewed change control.
// This is an integrity guard, not a signature or proof of human authorization. Ledger evidence remains separate.
// Revision 1, owner approval 2026-12-13 (G-119): WS-AC-04-05 and WS-T-04-05 added for D-WS-59; the original
// baseline digest was 2e1b88b9591e3df9ed57c05a5574f8ef7bc91fc92831009224fec9a41563406c with 182 mappings.
const BASELINE_DIGEST = '48460b57d5b9ca6578494c86723716197466069bf72ac54441e89a32f488ab81';
const MAPPINGS = 183;
const ROOT = 'docs/research/dashboard/workspace';
const packageId = /^WS-\d{2}$/;
const acceptanceId = /^WS-AC-(?:\d{2}(?:-\d{2})?|[A-Z]+-\d{2})$/;
const testId = /^WS-T-(?:\d{2}(?:-\d{2})?|[A-Z]+-\d{2})$/;
const packageKeys = ['id', 'title', 'dependsOn', 'size', 'acceptance', 'tests', 'objective', 'testLevel'];
const status = ['Not started', 'In progress', 'Partially done', 'Blocked', 'Done'];
const read = (path) => readFileSync(path, 'utf8');
const sequence = (prefix, start, end) =>
  Array.from({ length: end - start + 1 }, (_, i) => prefix + String(start + i).padStart(2, '0'));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const nonempty = (x) => typeof x === 'string' && x.trim().length > 0;
const cells = (line) =>
  line
    .trim()
    .slice(1, -1)
    .split(/(?<!\\)\|/)
    .map((cell) => cell.trim());

export function load() {
  return {
    spec: read('docs/research/dashboard/workspace-specification.md'),
    manifest: JSON.parse(read(ROOT + '/work-packages.json')),
    acceptance: read(ROOT + '/acceptance-matrix.md'),
    tests: read(ROOT + '/test-matrix.md'),
    backlog: read(ROOT + '/backlog.md'),
    delivery: JSON.parse(read(ROOT + '/delivery-packages.json')),
    deliveryBacklog: read(ROOT + '/delivery-backlog.md'),
  };
}

function table(text, header, label, errors) {
  const all = text.split('\n');
  const lines = all.filter((line) => /^\|.*\|\s*$/.test(line));
  const start = all.findIndex((line) => /^\|.*\|\s*$/.test(line));
  if (start < 0 || !same(all.slice(start, start + lines.length), lines)) {
    errors.push(label + ': expected one contiguous table');
  }
  if (!same(cells(lines[0] ?? ''), header)) errors.push(label + ': invalid header');
  const separator = cells(lines[1] ?? '');
  if (separator.length !== header.length || separator.some((cell) => !/^:?-{3,}:?$/.test(cell))) {
    errors.push(label + ': invalid table separator');
  }
  return lines.slice(2).map((line) => {
    const row = cells(line);
    if (row.length !== header.length || row.some((cell) => !nonempty(cell))) errors.push(label + ': invalid row');
    return row;
  });
}

function index(rows, pattern, label, errors) {
  const map = new Map();
  for (const row of rows) {
    const id = row[0];
    if (!pattern.test(id)) errors.push(label + ': invalid id ' + id);
    if (map.has(id)) errors.push(label + ': duplicate ' + id);
    map.set(id, row);
  }
  return map;
}

const deliveryId = /^DP-\d{2}$/;
const historicalIds = ['WS-00', 'WS-01', 'WS-06'];

function checkDelivery(delivery, backlog, originals, historicalLedger, errors) {
  if (
    delivery?.schemaVersion !== 1 ||
    delivery.status !== 'active' ||
    !same(delivery.historical, historicalIds) ||
    !Array.isArray(delivery.packages) ||
    typeof backlog !== 'string'
  ) {
    errors.push('invalid active delivery manifest or ledger');
    return;
  }
  const units = new Map();
  const owners = new Map();
  for (const unit of delivery.packages) {
    if (
      !deliveryId.test(unit?.id) ||
      !nonempty(unit.title) ||
      !Array.isArray(unit.originals) ||
      !unit.originals.length ||
      !Array.isArray(unit.dependsOn)
    ) {
      errors.push('invalid delivery package');
      continue;
    }
    if (units.has(unit.id)) errors.push('duplicate delivery package ' + unit.id);
    units.set(unit.id, unit);
    for (const id of unit.originals) {
      if (!originals.has(id) || historicalIds.includes(id) || owners.has(id)) {
        errors.push('invalid or duplicate delivery ownership ' + id);
      }
      owners.set(id, unit.id);
    }
  }
  if (units.size < 5 || units.size > 10) errors.push('expected 5–10 delivery packages');
  for (const id of sequence('WS-', 0, 28)) {
    if (historicalIds.includes(id)) {
      if (historicalLedger.get(id)?.[2] !== 'Done') errors.push('historical completion missing ' + id);
    } else if (!owners.has(id)) errors.push('missing delivery ownership ' + id);
  }

  const rows = table(backlog, ['ID', 'Item', 'Status', 'Evidence / blocker'], 'delivery ledger', errors);
  const ledger = index(rows, deliveryId, 'delivery ledger', errors);
  if (!same([...ledger.keys()].sort(), [...units.keys()].sort())) errors.push('delivery ledger coverage');
  for (const [id, unit] of units) {
    const required = new Set();
    for (const original of unit.originals) {
      for (const dep of originals.get(original)?.dependsOn ?? []) {
        const projected = owners.get(dep) ?? dep;
        if (projected !== id) required.add(projected);
      }
    }
    if (!same([...unit.dependsOn].sort(), [...required].sort())) errors.push('delivery dependency projection ' + id);
    const [, title, state, evidence] = ledger.get(id) ?? [];
    if (title !== unit.title || !status.includes(state)) errors.push('invalid delivery ledger entry ' + id);
    if (state === 'Not started') {
      for (const original of unit.originals) {
        if (['In progress', 'Partially done', 'Done'].includes(historicalLedger.get(original)?.[2])) {
          errors.push('delivery status behind original ' + id + ' → ' + original);
        }
      }
    }
    if (state === 'Done') {
      if (!/\bPR #[1-9]\d* — \S/.test(evidence)) errors.push('missing delivery Done evidence ' + id);
      for (const dep of unit.dependsOn) {
        if ((ledger.get(dep) ?? historicalLedger.get(dep))?.[2] !== 'Done') {
          errors.push('delivery Done before dependency ' + id + ' → ' + dep);
        }
      }
      for (const original of unit.originals) {
        if (historicalLedger.get(original)?.[2] !== 'Done') errors.push('delivery Done before original ' + original);
      }
    }
  }
  const visiting = new Set();
  const checked = new Set();
  function visit(id) {
    if (visiting.has(id)) {
      errors.push('delivery dependency cycle ' + id);
      return;
    }
    if (checked.has(id) || !units.has(id)) return;
    visiting.add(id);
    for (const dep of units.get(id).dependsOn) visit(dep);
    visiting.delete(id);
    checked.add(id);
  }
  for (const id of units.keys()) visit(id);
}

export function analyze(data) {
  const errors = [];
  if (!data || typeof data !== 'object') return ['invalid workspace input'];
  const { spec, manifest, acceptance, tests, backlog } = data;
  if (![spec, acceptance, tests, backlog].every((value) => typeof value === 'string')) {
    return ['invalid workspace document input'];
  }
  const expectedPackages = sequence('WS-', 0, 28);
  const expectedDecisions = sequence('D-WS-', 1, 65);
  const decisionRows = spec
    .split('\n')
    .filter((line) => /^\|\s*D-WS-/.test(line))
    .map(cells);
  const decisions = index(decisionRows, /^D-WS-\d{2}$/, 'decision', errors);
  if (!same([...decisions.keys()].sort(), expectedDecisions) || decisionRows.length !== 65) {
    errors.push('decision register must contain exactly the 65 baseline identifiers');
  }
  if (decisionRows.some((row) => row.length !== 2 || !nonempty(row[1]))) errors.push('decision: empty or invalid row');
  const packageRows = spec
    .split('\n')
    .filter((line) => /^\|\s*WS-\d{2}\s*\|/.test(line))
    .map(cells);
  const baseline = index(packageRows, packageId, 'specification package', errors);
  if (!same([...baseline.keys()].sort(), expectedPackages) || packageRows.length !== 29) {
    errors.push('specification package set differs from approved planning baseline');
  }
  if (
    !manifest ||
    !same(Object.keys(manifest).sort(), ['baseRevision', 'packages', 'schemaVersion', 'status']) ||
    manifest.schemaVersion !== 1 ||
    !['proposed', 'accepted'].includes(manifest.status) ||
    !/^[0-9a-f]{40}$/.test(manifest.baseRevision) ||
    !Array.isArray(manifest.packages)
  ) {
    return [...errors, 'package manifest: invalid schema'];
  }
  const packages = new Map();
  for (const p of manifest.packages) {
    if (!p || typeof p !== 'object' || Array.isArray(p)) {
      errors.push('package: invalid entry');
      continue;
    }
    if (typeof p.id !== 'string' || !packageId.test(p.id) || !same(Object.keys(p).sort(), [...packageKeys].sort())) {
      errors.push('package: invalid identifier or schema');
      continue;
    }
    if (packages.has(p.id)) errors.push('duplicate package ' + p.id);
    if (!['M', 'L'].includes(p.size)) errors.push(p.id + ': invalid size');
    if (![p.title, p.objective, p.testLevel].every(nonempty)) errors.push(p.id + ': missing text');
    for (const key of ['dependsOn', 'acceptance', 'tests']) {
      if (!Array.isArray(p[key]) || p[key].some((id) => !nonempty(id))) {
        errors.push(p.id + ': invalid ' + key);
        continue;
      }
      if (new Set(p[key]).size !== p[key].length) errors.push(p.id + ': duplicate ' + key);
    }
    if (['dependsOn', 'acceptance', 'tests'].some((key) => !Array.isArray(p[key]) || !p[key].every(nonempty))) {
      continue;
    }
    packages.set(p.id, p);
    const row = baseline.get(p.id);
    const suffix = String(p.id).slice(3);
    const expected = 'WS-AC-' + suffix + ' → WS-T-' + suffix + ': ' + p.objective;
    if (
      !row ||
      row.length !== 6 ||
      row[1] !== p.title ||
      !same(row[2].match(/WS-\d{2}/g) ?? [], p.dependsOn) ||
      row[3] !== p.size ||
      row[4] !== expected ||
      row[5] !== p.testLevel
    ) {
      errors.push(p.id + ': specification mismatch');
    }
    if (!p.acceptance.includes('WS-AC-' + suffix) || !p.tests.includes('WS-T-' + suffix)) {
      errors.push(p.id + ': missing aggregate acceptance/test');
    }
  }
  if (!same([...packages.keys()].sort(), expectedPackages) || manifest.packages.length !== 29) {
    errors.push('package manifest must contain exactly the 29 baseline packages');
  }
  const visiting = new Set();
  const visited = new Set();
  function visit(id) {
    if (visiting.has(id)) {
      errors.push('dependency cycle at ' + id);
      return;
    }
    if (visited.has(id)) return;
    visiting.add(id);
    for (const dep of packages.get(id).dependsOn) {
      if (!packages.has(dep)) errors.push(id + ': unknown dependency ' + dep);
      else visit(dep);
    }
    visiting.delete(id);
    visited.add(id);
  }
  for (const id of packages.keys()) visit(id);

  const ar = table(acceptance, ['Acceptance', 'Package', 'Required assertion', 'Test'], 'acceptance', errors);
  const tr = table(tests, ['Test', 'Package', 'Acceptance', 'Level', 'Expected result'], 'test', errors);
  if (manifest.status !== 'accepted') errors.push('manifest status differs from owner-approved registration');
  // The original digest pins the proposed baseline content; the owner approved the status transition only.
  const baselineManifest = { ...manifest, status: 'proposed' };
  const digest = createHash('sha256')
    .update(
      JSON.stringify({
        decisions: decisionRows,
        packages: packageRows,
        manifest: baselineManifest,
        acceptance: ar,
        tests: tr,
      }),
    )
    .digest('hex');
  if (digest !== BASELINE_DIGEST) errors.push('baseline digest mismatch: reviewed change control required');
  const am = index(ar, acceptanceId, 'acceptance', errors);
  const tm = index(tr, testId, 'test', errors);
  if (ar.length !== MAPPINGS || am.size !== MAPPINGS || tr.length !== MAPPINGS || tm.size !== MAPPINGS) {
    errors.push(`acceptance and test registers must each contain ${MAPPINGS} unique baseline mappings`);
  }
  const assignedA = new Set();
  const assignedT = new Set();
  for (const p of packages.values()) {
    for (const id of p.acceptance) {
      if (assignedA.has(id)) errors.push('duplicate acceptance assignment ' + id);
      assignedA.add(id);
      const row = am.get(id);
      if (!row || row[1] !== p.id) errors.push(p.id + ': missing or misassigned acceptance ' + id);
    }
    for (const id of p.tests) {
      if (assignedT.has(id)) errors.push('duplicate test assignment ' + id);
      assignedT.add(id);
      const row = tm.get(id);
      if (!row || row[1] !== p.id) errors.push(p.id + ': missing or misassigned test ' + id);
    }
  }
  for (const [id, row] of am) {
    const [, owner, assertion, test] = row;
    const target = tm.get(test);
    if (!assignedA.has(id) || !assignedT.has(test) || !packages.has(owner)) {
      errors.push('unassigned acceptance/test ' + id);
    }
    if (!target || target[1] !== owner || target[2] !== id || target[4] !== assertion) {
      errors.push('reciprocal acceptance/test mismatch ' + id);
    }
    const p = packages.get(owner);
    if (p && id === 'WS-AC-' + owner.slice(3) && (assertion !== p.objective || target?.[3] !== p.testLevel)) {
      errors.push('aggregate acceptance differs from package ' + owner);
    }
  }
  for (const [id, row] of tm) {
    const target = am.get(row[2]);
    if (!assignedT.has(id) || !target || target[3] !== id || target[1] !== row[1]) {
      errors.push('reciprocal test/acceptance mismatch ' + id);
    }
  }

  const lr = table(backlog, ['ID', 'Item', 'Status', 'Evidence / blocker'], 'ledger', errors);
  const ledger = index(lr, packageId, 'ledger package', errors);
  if (!same([...ledger.keys()].sort(), expectedPackages) || lr.length !== 29) errors.push('ledger package coverage');
  for (const [id, row] of ledger) {
    const [, title, state, evidence] = row;
    if (packages.get(id)?.title !== title) errors.push(id + ': ledger title differs from package');
    if (!status.includes(state)) errors.push(id + ': invalid ledger status');
    if (['Blocked', 'Partially done'].includes(state) && !nonempty(evidence)) {
      errors.push(id + ': missing blocker/evidence');
    }
    if (state === 'Done') {
      if (manifest.status !== 'accepted') errors.push(id + ': Done while manifest is proposed');
      // A bare sha and CI run is accepted only for the three packages completed before the same-PR rule.
      const historicalEvidence =
        historicalIds.includes(id) && /\b[0-9a-f]{40}\b/.test(evidence) && /\brun \d+\b/.test(evidence);
      const implementationPr = /\bPR #[1-9]\d* — \S/.test(evidence);
      if (!historicalEvidence && !implementationPr) {
        errors.push(id + ': Done without implementation PR and evidence or historical sha and CI run');
      }
      for (const dep of packages.get(id)?.dependsOn ?? []) {
        if (ledger.get(dep)?.[2] !== 'Done') errors.push(id + ': Done before dependency ' + dep);
      }
    }
  }
  checkDelivery(data.delivery, data.deliveryBacklog, packages, ledger, errors);
  return errors;
}

const git = (args, cwd) =>
  execFileSync('git', args, {
    cwd,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
    maxBuffer: 64 * 1024 * 1024,
  });
const succeeds = (args, cwd) => {
  try {
    git(args, cwd);
    return true;
  } catch {
    return false;
  }
};

/**
 * G-127: reads a mapping's cited revision from the repository history (argument arrays, no shell). The sha must name a
 * commit in the history of HEAD; a commit object outside it (dangling, or only on another clone's branch) does not
 * count. Returns `{ commit: false, shallow }` when it is not (`shallow` when the clone is truncated and so cannot prove
 * it: the typed "revision unavailable" case), else `{ commit: true, text }` with the file at that commit, or null when
 * the file is absent there. `cwd` is the repository (default: the working directory).
 */
export function readGitRevision(revision, path, { cwd } = {}) {
  if (typeof revision !== 'string' || !/^[0-9a-f]{40}$/.test(revision)) {
    throw new Error(`readGitRevision: ${String(revision)} is not a 40-character commit sha`);
  }
  const inHistory =
    succeeds(['cat-file', '-e', `${revision}^{commit}`], cwd) &&
    succeeds(['merge-base', '--is-ancestor', revision, 'HEAD'], cwd);
  if (!inHistory) {
    return { commit: false, shallow: git(['rev-parse', '--is-shallow-repository'], cwd).trim() === 'true' };
  }
  if (!succeeds(['cat-file', '-e', `${revision}:${path}`], cwd)) return { commit: true, text: null };
  return { commit: true, text: git(['show', `${revision}:${path}`], cwd) };
}

const readSource = (path) => {
  try {
    return read(path);
  } catch {
    return null;
  }
};
const mappingInputs = () => ({
  tasks: planTaskIds(read('docs/research/reps-implementation-plan.md')),
  packages: new Set(JSON.parse(read('docs/flow-07/work-packages.json')).map((p) => p.id)),
  readSource,
  readRevision: readGitRevision,
});

/** WS-18: the explicit PT→WP mapping, validated against the plan's tasks, the app packages and its cited sources. */
export function checkMapping() {
  return validateMapping(JSON.parse(read(MAPPING_PATH)), mappingInputs());
}

/**
 * G-127 negative self-test on the real mapping and the real history: an unknown sha and a malformed sha must fail,
 * the recorded revisions must pass. Returns the defects the check failed to catch.
 */
export function selfTest() {
  const real = JSON.parse(read(MAPPING_PATH));
  const inputs = mappingInputs();
  const problems = [];
  if (validateMapping(real, inputs).length) problems.push('a recorded revision did not pass');
  const cases = [
    ['an unknown sha', '0'.repeat(40), /source revision 0{40} (is not a commit|unavailable)/],
    ['a malformed sha', 'HEAD', /source revision must be a 40-character commit sha/],
  ];
  for (const [name, revision, expected] of cases) {
    const broken = structuredClone(real);
    broken.mappings[0].source.revision = revision;
    if (!validateMapping(broken, inputs).some((error) => expected.test(error))) {
      problems.push(`did not catch ${name}`);
    }
  }
  return problems;
}

/** G-128: the milestone exit-evidence file, validated against the plan's milestones and their listed gates. */
export function checkMilestoneEvidence() {
  return validateMilestoneEvidence(JSON.parse(read(MILESTONE_EVIDENCE_PATH)), {
    milestones: planMilestoneGates(read('docs/research/reps-implementation-plan.md')),
  });
}

function main() {
  let errors;
  try {
    errors = [
      ...selfTest().map((problem) => `self-test: ${problem}`),
      ...analyze(load()),
      ...checkMapping(),
      ...checkMilestoneEvidence(),
    ];
  } catch (error) {
    errors = ['invalid or unreadable workspace input: ' + String(error)];
  }
  if (errors.length) {
    console.error(errors.map((error) => 'FAIL ' + error).join('\n'));
    if (git(['rev-parse', '--is-shallow-repository']).trim() === 'true') {
      console.error(
        'This is a shallow clone, so cited source revisions cannot be proved: run `git fetch --unshallow`, then check again.',
      );
    }
    process.exitCode = 1;
  } else {
    console.log(
      `workspace traceability: self-test passed (unknown and malformed revision caught); 65 decisions, 29 packages, ${MAPPINGS} reciprocal acceptance/test mappings, PT→WP mapping valid at its cited revisions, milestone evidence valid`,
    );
  }
}

if (isMain(import.meta.url)) main();
