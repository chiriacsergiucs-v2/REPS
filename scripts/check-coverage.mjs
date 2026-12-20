#!/usr/bin/env node
// Traceability coverage (QG-24, D-603; WP-013): every acceptance criterion (AC), business rule (BR) and test vector
// (TV) defined in FLOW 03 is covered by at least one active test in docs/flow-06/test-matrix.md; every id a test covers
// is defined; every active T-### is assigned to exactly one work package and a retired one to none; the coverage table
// and the status counts in test-matrix.md agree with the rows. The work packages are frozen since D-728
// (`planning/README.md`): a test added after the freeze is in no work package and is assigned instead to exactly one
// planning task through that task's `needs.tests` in `planning/tasks.json`. A negative self-test runs first: corrupted in-memory
// copies of the real data must fail.
import { readFileSync } from 'node:fs';
import { isMain } from './lib/is-main.mjs';

const read = (p) => readFileSync(p, 'utf8');

export function load() {
  return {
    specs: read('docs/flow-03/functional-specs.md'),
    rules: read('docs/flow-03/business-rules.md'),
    matrix: read('docs/flow-06/test-matrix.md'),
    wps: JSON.parse(read('docs/flow-07/work-packages.json')),
    tasks: JSON.parse(read('planning/tasks.json')).tasks,
  };
}

function parse({ specs, rules, matrix }) {
  const defs = {
    AC: new Set([...specs.matchAll(/^\s*[-*]\s+\**(AC-F\d{3}-\d{2})\**:/gm)].map((m) => m[1])),
    BR: new Set([...rules.matchAll(/^\|\s*(BR-\d{3})\s*\|/gm)].map((m) => m[1])),
    TV: new Set([...rules.matchAll(/^\|\s*(TV-\d{3})\s*\|/gm)].map((m) => m[1])),
  };
  const start = matrix.indexOf('## Matrix');
  const end = matrix.indexOf('## Reverse index', start);
  const body = start < 0 ? '' : matrix.slice(start, end < 0 ? undefined : end);
  const header =
    body
      .match(/^\|\s*Test\s*\|.*$/m)?.[0]
      .split('|')
      .map((s) => s.trim()) ?? [];
  const iCovers = header.indexOf('Covers');
  const iStatus = header.indexOf('Status');
  const tests = [...body.matchAll(/^\|\s*(T-\d{3})\s*\|.*$/gm)].map((m) => {
    const cells = m[0].split('|').map((s) => s.trim());
    return { id: m[1], covers: cells[iCovers] ?? '', status: cells[iStatus] ?? '' };
  });
  return { defs, tests, iCovers, iStatus };
}

/** Returns the list of errors (empty = pass) and a summary. */
export function analyze(data) {
  const errors = [];
  const { defs, tests, iCovers, iStatus } = parse(data);
  if (iCovers < 0 || iStatus < 0) errors.push('test-matrix.md: matrix header lacks Covers or Status');
  for (const [fam, set] of Object.entries(defs)) if (!set.size) errors.push(`no ${fam} definitions found`);
  const seen = new Set();
  for (const t of tests) {
    if (seen.has(t.id)) errors.push(`${t.id} is defined twice in the matrix`);
    seen.add(t.id);
  }
  const retired = new Set(tests.filter((t) => t.status === 'retired').map((t) => t.id));
  const active = tests.filter((t) => !retired.has(t.id));
  const ID = /AC-F\d{3}-\d{2}|BR-\d{3}|TV-\d{3}/g;
  const mapped = new Set();
  for (const t of active)
    for (const id of t.covers.match(ID) ?? []) {
      mapped.add(id);
      const fam = id.slice(0, 2);
      if (!defs[fam].has(id)) errors.push(`${t.id} covers ${id}, which FLOW 03 does not define`);
    }
  for (const [fam, set] of Object.entries(defs)) {
    const unmapped = [...set].filter((id) => !mapped.has(id));
    if (unmapped.length) errors.push(`${fam} not covered by an active test: ${unmapped.join(', ')}`);
  }
  // Every active test in exactly one work package, or, when it was added after the D-728 freeze and so is in no work
  // package, in exactly one planning task; retired tests in none; packages cite only matrix tests.
  const where = {};
  for (const w of data.wps) for (const t of w.tests ?? []) (where[t] ??= []).push(w.id);
  const inTasks = {};
  for (const task of data.tasks ?? []) for (const t of task.needs?.tests ?? []) (inTasks[t] ??= []).push(task.number);
  for (const t of active) {
    const n = where[t.id]?.length ?? 0;
    const k = inTasks[t.id]?.length ?? 0;
    if (n === 0 && k === 1) continue;
    if (n !== 1)
      errors.push(
        `${t.id} is in ${n} work packages${n ? ` (${where[t.id].join(', ')})` : ''}; expected 1` +
          (n === 0 ? ` (or, added after the D-728 freeze, in 1 planning task; it is in ${k})` : ''),
      );
  }
  for (const id of retired) if (where[id]) errors.push(`${id} is retired but assigned to ${where[id].join(', ')}`);
  for (const id of Object.keys(where))
    if (!seen.has(id)) errors.push(`${where[id].join(', ')} cite ${id}, not in the matrix`);
  // The coverage table and the status counts agree with the rows.
  const names = { AC: 'Acceptance criteria', BR: 'Business rules', TV: 'Test vectors' };
  for (const [fam, label] of Object.entries(names)) {
    const row = data.matrix.match(
      new RegExp(`^\\|\\s*${label} \\(${fam}\\)\\s*\\|\\s*(\\d+)\\s*\\|\\s*(\\d+) / (\\d+)\\s*\\|`, 'm'),
    );
    const n = defs[fam].size;
    const m = [...defs[fam]].filter((id) => mapped.has(id)).length;
    if (!row) errors.push(`test-matrix.md: no coverage row for ${fam}`);
    else if (+row[1] !== n || +row[2] !== m || +row[3] !== n)
      errors.push(
        `test-matrix.md coverage row ${fam} says ${row[1]}, ${row[2]} / ${row[3]}; rows give ${n}, ${m} / ${n}`,
      );
  }
  const ready = active.filter((t) => t.status === 'ready').length;
  const blocked = active.filter((t) => t.status.startsWith('blocked')).length;
  const other = active.filter((t) => t.status !== 'ready' && !t.status.startsWith('blocked')).map((t) => t.id);
  if (other.length) errors.push(`tests with an unknown status: ${other.join(', ')}`);
  const counts = data.matrix.match(/(\d+) ids \(T-001\.\.T-(\d{3})\)[^]*?(\d+) active: ready (\d+), blocked (\d+)/);
  if (!counts) errors.push('test-matrix.md: no "N ids (T-001..T-NNN) … N active: ready N, blocked N" sentence');
  else {
    const want = [
      tests.length,
      tests.length ? tests[tests.length - 1].id.slice(2) : '000',
      active.length,
      ready,
      blocked,
    ];
    const got = [+counts[1], counts[2], +counts[3], +counts[4], +counts[5]];
    if (JSON.stringify(got) !== JSON.stringify(want))
      errors.push(`test-matrix.md counts say ${JSON.stringify(got)}; rows give ${JSON.stringify(want)}`);
  }
  const summary = `AC ${defs.AC.size}, BR ${defs.BR.size}, TV ${defs.TV.size} all covered; ${active.length} active tests (${ready} ready, ${blocked} blocked) each in one package; ${retired.size} retired in none`;
  return { errors, summary };
}

export function selfTest(real) {
  const clone = () => ({ ...real, wps: structuredClone(real.wps), tasks: structuredClone(real.tasks) });
  const cases = [];
  // 1. An AC that no test covers.
  const anAc = real.specs.match(/^\s*[-*]\s+\**(AC-F\d{3}-\d{2})\**:/m)[1];
  const c1 = clone();
  c1.matrix = real.matrix.replaceAll(anAc, 'AC-F999-99');
  cases.push(['an uncovered AC', c1, anAc]);
  // 2. A test assigned to two packages.
  const c2 = clone();
  const t = c2.wps.find((w) => w.tests.length).tests[0];
  c2.wps.find((w) => !w.tests.includes(t)).tests.push(t);
  cases.push(['a test in two packages', c2, t]);
  // 3. A test in no package.
  const c3 = clone();
  const w3 = c3.wps.find((w) => w.tests.length);
  const t3 = w3.tests.shift();
  cases.push(['a test in no package', c3, t3]);
  // 3b. A test in no package that two planning tasks claim.
  const c3b = clone();
  const t3b = c3b.wps.find((w) => w.tests.length).tests.shift();
  for (const task of c3b.tasks.slice(0, 2)) task.needs.tests.push(t3b);
  cases.push(['a test in no package and two planning tasks', c3b, t3b]);
  // 4. A BR definition removed while tests still cite it.
  const aBr = real.rules.match(/^\|\s*(BR-\d{3})\s*\|/m)[1];
  const c4 = clone();
  c4.rules = real.rules.replace(new RegExp(`^\\|\\s*${aBr}\\s*\\|`, 'm'), '| XX-000 |');
  cases.push(['a covered id that is not defined', c4, aBr]);
  const problems = [];
  for (const [name, data, needle] of cases) {
    const { errors } = analyze(data);
    if (!errors.some((e) => e.includes(needle))) problems.push(`self-test did not catch ${name} (${needle})`);
  }
  return problems;
}

if (isMain(import.meta.url)) {
  const real = load();
  const problems = selfTest(real);
  const { errors, summary } = analyze(real);
  const all = [...problems.map((p) => `self-test: ${p}`), ...errors];
  if (all.length) {
    console.error(all.map((e) => `FAIL ${e}`).join('\n'));
    process.exit(1);
  }
  console.log(`coverage: self-test passed (5 injected defects caught); ${summary}`);
}
