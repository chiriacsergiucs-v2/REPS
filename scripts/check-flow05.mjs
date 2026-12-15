#!/usr/bin/env node
// FLOW 05 validators, ported from docs/flow-05/stage-report.md (FLOW 09 RV5-007 rest, G-002): the screen, UIAC,
// component, route, acceptance and feature cross-checks (`validate05.mjs`), the copy-key register (`copy.mjs`) and the
// contrast table (`contrast-check.mjs`). Usage: node scripts/check-flow05.mjs [--write]. `--write` regenerates the
// copy register in docs/flow-05/screens.md; without it the register must already equal the regenerated one.
// A negative self-test runs first: corrupted in-memory copies of the real files must fail the named check.
import { readFileSync, writeFileSync } from 'node:fs';

const read = (path) => readFileSync(path, 'utf8');
const FILES = {
  screens: 'docs/flow-05/screens.md',
  navigation: 'docs/flow-05/navigation.md',
  components: 'docs/flow-05/components.md',
  uiTests: 'docs/flow-05/ui-tests.md',
  specs: 'docs/flow-03/functional-specs.md',
  features: 'docs/flow-02/features.json',
  designSystem: 'docs/flow-05/design-system.md',
};
const ELIGIBLE = ['v1-standalone', 'v1-prereq', 'foundational'];

export function load() {
  return Object.fromEntries(Object.entries(FILES).map(([key, path]) => [key, read(path)]));
}

/** The cross-checks of `validate05.mjs`; returns [PASS|FAIL, name, detail] rows. */
export function validate(files) {
  const { screens: S, navigation: N, components: C, uiTests: U, specs: FS } = files;
  const parsed = JSON.parse(files.features);
  const list = Array.isArray(parsed) ? parsed : parsed.features;
  const eligible = new Set(list.filter((f) => ELIGIBLE.includes(f.eligibility ?? f.classification)).map((f) => f.id));
  const rows = [];
  const ok = (name, condition, detail = '') => rows.push([condition ? 'PASS' : 'FAIL', name, detail]);

  const scr = [...S.matchAll(/^## (SCR-\d{3})/gm)].map((m) => m[1]);
  ok('SCR ids unique', new Set(scr).size === scr.length, `${scr.length} screens`);
  const sections = new Map(
    S.split(/\n## /)
      .slice(1)
      .filter((s) => /^SCR-\d{3}/.test(s))
      .map((s) => [s.slice(0, 7), s]),
  );
  const uiacDef = [...S.matchAll(/^ {2}- (UIAC-SCR\d{3}-\d{2}): (.*)$/gm)];
  const live = uiacDef.filter((m) => !m[2].startsWith('**Retired')).map((m) => m[1]);
  const retired = uiacDef.filter((m) => m[2].startsWith('**Retired')).map((m) => m[1]);
  ok(
    'UIAC ids unique',
    new Set(uiacDef.map((m) => m[1])).size === uiacDef.length,
    `${live.length} live, ${retired.length} retired`,
  );
  const uiTable = new Set([...U.matchAll(/UIAC-SCR\d{3}-\d{2}/g)].map((m) => m[0]));
  ok(
    'every live UIAC in ui-tests.md',
    live.every((u) => uiTable.has(u)),
    live.filter((u) => !uiTable.has(u)).join(' '),
  );
  ok(
    'no retired UIAC in ui-tests.md table',
    retired.every((u) => !uiTable.has(u)),
  );

  const cmpDef = new Set([...C.matchAll(/(?:^\| |\*\*)(CMP-\d{3})/gm)].map((m) => m[1]));
  cmpDef.add('CMP-027'); // recorded as not assigned in components.md § 2
  const cmpRef = new Set([...(S + N + C).matchAll(/CMP-\d{3}/g)].map((m) => m[0]));
  ok(
    'every CMP reference defined',
    [...cmpRef].every((c) => cmpDef.has(c)),
    [...cmpRef].filter((c) => !cmpDef.has(c)).join(' '),
  );
  const routes = [...N.matchAll(/^\| (RT-\d{2}) \|/gm)].map((m) => m[1]);
  ok('37 unique routes', routes.length === 37 && new Set(routes).size === 37, `${routes.length}`);

  const acAll = new Set([...FS.matchAll(/^\s*- (AC-F\d{3}-\d{2}):/gm)].map((m) => m[1]));
  const coverage = S.slice(S.indexOf('### Mapped criteria'), S.indexOf('## Decisions of this document'));
  const mappedPart = coverage.slice(0, coverage.indexOf('### Unmapped'));
  const unmappedPart = coverage.slice(coverage.indexOf('### Unmapped'));
  const mapped = [...mappedPart.matchAll(/^\| (AC-F\d{3}-\d{2}) \| ([^|]*)\|/gm)];
  const unmapped = [...unmappedPart.matchAll(/^\| (AC-F\d{3}-\d{2}) \|/gm)].map((m) => m[1]);
  const both = [...mapped.map((m) => m[1]), ...unmapped];
  ok(
    'every FLOW 03 AC mapped or unmapped exactly once',
    both.length === acAll.size && [...acAll].every((a) => both.includes(a)) && new Set(both).size === both.length,
    `${acAll.size} ACs, ${mapped.length} mapped, ${unmapped.length} unmapped; missing ${[...acAll].filter((a) => !both.includes(a)).join(' ')}; extra ${both.filter((a) => !acAll.has(a)).join(' ')}`,
  );
  const proves = new Map();
  for (const [id, section] of sections) {
    const line = section.match(/^- \*\*Proves:\*\*((?:.*)(?:\n {2}.*)*)/m);
    for (const a of line ? line[1].matchAll(/AC-F\d{3}-\d{2}/g) : []) {
      if (!proves.has(a[0])) proves.set(a[0], new Set());
      proves.get(a[0]).add(id);
    }
  }
  const bad = [];
  for (const [, ac, cell] of mapped) {
    const table = new Set(cell.match(/SCR-\d{3}/g));
    const proved = proves.get(ac) || new Set();
    if (table.size !== proved.size || [...table].some((x) => !proved.has(x)))
      bad.push(`${ac}: table ${[...table]} proves ${[...proved]}`);
  }
  ok('coverage table equals Proves lines', bad.length === 0, bad.join('; '));
  ok(
    'no unmapped AC is in a Proves line',
    unmapped.every((a) => !proves.has(a)),
    unmapped.filter((a) => proves.has(a)).join(' '),
  );

  const index = [...S.matchAll(/^\| (SCR-\d{3}) \|[^|]*\|[^|]*\|[^|]*\| ([^|]*)\|/gm)];
  const used = new Set(index.flatMap((m) => m[2].match(/F-\d{3}/g) || []));
  ok(
    'screens only for eligible features',
    [...used].every((f) => eligible.has(f)),
    [...used].filter((f) => !eligible.has(f)).join(' '),
  );
  ok(
    'every eligible feature except F-013 has a screen',
    [...eligible].filter((f) => f !== 'F-013').every((f) => used.has(f)),
    `${eligible.size} eligible; missing ${[...eligible].filter((f) => f !== 'F-013' && !used.has(f)).join(' ')}`,
  );
  ok(
    'no invitation token in a path or next (D-410)',
    !/\/invitatie\/(:token|<token>)|next=\/invitatie\//.test(S + N + U),
  );
  ok('no capability gate left (RV3-009)', !/capability\?:|\| T \||\[trainer capability\]/.test(S + N + C));
  return rows;
}

const KEY_DEF = /`k:([A-Za-z0-9_.]+)` "([^"]*)" \(([^)]*)\) \[(P|A(?::[\d-]+)?|B:[\d-]+)\]/g;
const REGISTER = /<!-- COPY-REGISTER:START -->[\s\S]*<!-- COPY-REGISTER:END -->/;

/** The copy-key register of `copy.mjs`: keys defined in screens.md and navigation.md, conflicts, undefined keys. */
export function copyKeys(files) {
  const flat = files.screens.replace(/\n\s+/g, ' ');
  const nav = files.navigation.replace(/\n\s+/g, ' ');
  const map = new Map();
  const conflicts = [];
  for (const m of flat.matchAll(KEY_DEF)) {
    const [, key, ro, en, src] = m;
    if (map.has(key)) {
      if (map.get(key).ro !== ro) conflicts.push(key);
    } else map.set(key, { ro, en, src });
  }
  for (const m of nav.matchAll(KEY_DEF)) {
    const [, key, ro, en, src] = m;
    if (!map.has(key)) map.set(key, { ro, en, src, from: 'navigation.md' });
    else if (map.get(key).ro !== ro) conflicts.push(key);
  }
  const refs = [...flat.matchAll(/`k:([A-Za-z0-9_.]+)`/g), ...nav.matchAll(/`k:([A-Za-z0-9_.]+)`/g)].map((m) => m[1]);
  const undefinedKeys = [...new Set(refs)].filter((key) => !map.has(key));
  const proposed = [...map.values()].filter((v) => v.src === 'P').length;
  const approved = [...map.values()].filter((v) => v.src === 'A' || v.src.startsWith('A:')).length;
  return { map, conflicts, undefinedKeys, proposed, approved, baseline: map.size - proposed - approved };
}

/** The register block `copy.mjs write` puts into screens.md. */
export function registerBlock({ map, proposed, approved }) {
  const cell = (text) => text.replace(/\|/g, '\\|');
  const rows = [...map.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(
      ([key, v]) =>
        `| \`${key}\` | ${cell(v.ro)} | ${cell(v.en)} | ${v.src === 'P' ? 'proposed copy' : v.src === 'A' ? 'approved (owner, 2026-12-14)' : v.src.startsWith('A:') ? `approved (owner, ${v.src.slice(2)})` : v.src}${v.from ? ' (defined in navigation.md)' : ''} |`,
    );
  return `<!-- COPY-REGISTER:START -->\n\n| Key | Romanian | English meaning | Source |\n| --- | --- | --- | --- |\n${rows.join('\n')}\n\nTotal: ${map.size} keys; ${proposed} proposed copy, ${approved} approved by the owner, ${map.size - proposed - approved} observed in the baseline.\n\n<!-- COPY-REGISTER:END -->`;
}

/** The checks on the copy register, as rows like `validate`. */
export function copyChecks(files) {
  const copy = copyKeys(files);
  const rows = [];
  rows.push([
    copy.conflicts.length ? 'FAIL' : 'PASS',
    'no copy key defined twice with different text',
    copy.conflicts.join(' '),
  ]);
  rows.push([
    copy.undefinedKeys.length ? 'FAIL' : 'PASS',
    'every referenced copy key defined',
    copy.undefinedKeys.join(' '),
  ]);
  const inSync = files.screens.match(REGISTER)?.[0] === registerBlock(copy);
  rows.push([
    inSync ? 'PASS' : 'FAIL',
    'copy register in screens.md equals the regenerated one',
    `${copy.map.size} keys; run --write`,
  ]);
  return { rows, copy };
}

const luminance = (hex) => {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const ratio = (a, b) => {
  const x = luminance(a);
  const y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};

/** `contrast-check.mjs`: recompute every row of design-system.md › Contrast ratios (computed). */
export function contrast(text) {
  const rows = text
    .split('\n')
    .filter((l) => /^\| (light|dark) \| `[A-Za-z0-9]+` #[0-9A-F]{6} \| `[A-Za-z0-9]+` #[0-9A-F]{6} \|/.test(l));
  const mismatches = [];
  let pass = 0;
  for (const line of rows) {
    const c = line.split('|').map((s) => s.trim());
    const [fg, bg] = [c[2], c[3]].map((s) => s.match(/#[0-9A-F]{6}/)[0]);
    const got = ratio(fg, bg).toFixed(2);
    const claimed = c[5].replace(':1', '');
    const min = Number(c[6].replace(':1', ''));
    const result = Number(got) >= min ? 'pass' : 'fail';
    if (got !== claimed || result !== c[7]) mismatches.push(`${line} -> ${got} ${result}`);
    if (result === 'pass') pass += 1;
  }
  return { rows: rows.length, pass, fail: rows.length - pass, mismatches };
}

/** All three checks as [PASS|FAIL, name, detail] rows. */
export function analyze(files) {
  const rows = [...validate(files), ...copyChecks(files).rows];
  const c = contrast(files.designSystem);
  rows.push([c.rows > 0 ? 'PASS' : 'FAIL', 'contrast table has rows', `${c.rows} rows`]);
  rows.push([
    c.mismatches.length === 0 ? 'PASS' : 'FAIL',
    'contrast ratios equal the computed ones',
    c.mismatches.join('; '),
  ]);
  rows.push([c.fail === 0 ? 'PASS' : 'FAIL', 'every contrast pair passes its minimum', `${c.fail} fail`]);
  return rows;
}

const failed = (rows, name) => rows.some(([status, n]) => status === 'FAIL' && n === name);

/** Corrupted in-memory copies of the real files; each must fail the named check, and the real files must pass. */
export function selfTest(files) {
  const errors = [];
  const base = analyze(files);
  for (const [, name] of base.filter(([status]) => status === 'FAIL')) errors.push(`real files fail: ${name}`);
  const firstLive = /^ {2}- (UIAC-SCR\d{3}-\d{2}): (?!\*\*Retired)/m.exec(files.screens)?.[1];
  const firstContrast = files.designSystem
    .split('\n')
    .find((l) => /^\| (light|dark) \| `[A-Za-z0-9]+` #[0-9A-F]{6} /.test(l));
  const defects = [
    ['duplicate screen id', 'SCR ids unique', { screens: files.screens + '\n## SCR-001 duplicate\n' }],
    [
      'live UIAC missing from ui-tests',
      'every live UIAC in ui-tests.md',
      { uiTests: files.uiTests.split(firstLive).join('UIAC-REMOVED') },
    ],
    ['undefined component', 'every CMP reference defined', { screens: files.screens + '\nUses CMP-999.\n' }],
    ['capability gate', 'no capability gate left (RV3-009)', { screens: files.screens + '\n[trainer capability]\n' }],
    [
      'token in a path',
      'no invitation token in a path or next (D-410)',
      { navigation: files.navigation + '\n/invitatie/:token\n' },
    ],
    [
      'copy key defined twice',
      'no copy key defined twice with different text',
      { screens: files.screens + '\n`k:zz.a` "Unu" (One) [P]\n`k:zz.a` "Doi" (Two) [P]\n' },
    ],
    [
      'undefined copy key',
      'every referenced copy key defined',
      { screens: files.screens + '\nShows `k:zz.never` here.\n' },
    ],
    [
      'stale copy register',
      'copy register in screens.md equals the regenerated one',
      { screens: files.screens + '\n`k:zz.new` "Nou" (New) [P]\n' },
    ],
    [
      'wrong contrast ratio',
      'contrast ratios equal the computed ones',
      {
        designSystem: files.designSystem.replace(
          firstContrast,
          firstContrast.replace(/\| (\d+\.\d+):1 \|/, '| 99.99:1 |'),
        ),
      },
    ],
  ];
  for (const [label, name, patch] of defects) {
    if (!failed(analyze({ ...files, ...patch }), name)) errors.push(`self-test: "${label}" did not fail "${name}"`);
  }
  return errors;
}

function main() {
  const files = load();
  const write = process.argv.includes('--write');
  if (write) {
    const block = registerBlock(copyKeys(files));
    writeFileSync(
      FILES.screens,
      files.screens.replace(REGISTER, () => block),
    );
    Object.assign(files, { screens: read(FILES.screens) });
  }
  const errors = selfTest(files);
  if (errors.length) {
    console.error(errors.join('\n'));
    process.exit(1);
  }
  const rows = analyze(files);
  const fails = rows.filter(([status]) => status === 'FAIL');
  for (const row of rows) if (row[0] === 'FAIL') console.error(row.join(' | '));
  const copy = copyKeys(files);
  const c = contrast(files.designSystem);
  console.log(
    `flow-05: self-test pass; ${rows.length} checks, ${rows.length - fails.length} PASS, ${fails.length} FAIL; ${copy.map.size} copy keys; ${c.rows} contrast rows`,
  );
  process.exit(fails.length ? 1 : 0);
}

if (import.meta.url === `file://${process.argv[1]}`) main();
