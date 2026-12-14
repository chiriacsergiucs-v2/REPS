#!/usr/bin/env node
// Builds the plan dashboard's data files from the feature-plan result documents (proposals only).
// Usage: node docs/research/dashboard/build-data.mjs [outDir]   (run from the repository root; default outDir is
// docs/research/dashboard/app/public/data). Parsing contract: docs/research/chain-of-thought-guide.md section 4.
// Writes plan.json (every entity and edge) and research.json (the research document's lines and headings).
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { normalizeWorkspace } from './workspace/model/normalize.mjs';
import { MAPPING_PATH, planTaskIds, validateMapping } from './workspace/model/mapping.mjs';
import {
  MILESTONE_EVIDENCE_PATH,
  exitEvidenceFrom,
  validateMilestoneEvidence,
} from './workspace/model/milestone-evidence.mjs';
import { parseLedger, projectProgress } from './workspace/model/progress.mjs';
import { readinessEvidence } from './workspace/model/readiness-evidence.mjs';
import { readGitRevision } from '../../../scripts/check-workspace-traceability.mjs';

const read = (p) => readFileSync(p, 'utf8');
// Table cells: split on unescaped pipes; an escaped `\|` inside a cell is a literal pipe.
const cells = (l) =>
  l
    .trim()
    .replace(/^\|+|\|+$/g, '')
    .split(/(?<!\\)\|/)
    .map((c) => c.trim().replace(/\\\|/g, '|'));
/** Rows of a table must all have the expected width; a malformed row fails the build instead of vanishing. */
const widths = (list, n, label) =>
  list.map(([i, c]) => {
    if (c.length !== n) throw new Error(`${label}: line ${i} has ${c.length} cells, expected ${n}`);
    return c;
  });
const rows = (text, pat) =>
  text
    .split('\n')
    .map((l, i) => [i + 1, l])
    .filter(([, l]) => pat.test(l))
    .map(([i, l]) => [i, cells(l)]);
const section = (text, start, end) => {
  const a = text.indexOf(start);
  if (a < 0) throw new Error(`section not found: ${start}`);
  const b = end ? text.indexOf(end, a + start.length) : text.length;
  if (b < 0) throw new Error(`section end not found: ${end}`);
  return text.slice(a, b);
};
/** '- Name: text' bullets at column 0; continuation lines indented. */
function bullets(block) {
  const out = {};
  let cur = null;
  for (const l of block.split('\n')) {
    const m = /^- ([A-Z][A-Za-z ]*?):\s?(.*)$/.exec(l);
    if (m) {
      cur = m[1];
      out[cur] = m[2];
      continue;
    }
    if (cur !== null && (l.startsWith('  ') || l.startsWith('\t'))) out[cur] += ` ${l.trim()}`;
    else if (cur !== null && l.trim() === '') cur = null;
  }
  for (const k of Object.keys(out)) out[k] = out[k].split(/\s+/).filter(Boolean).join(' ');
  return out;
}
const ids = (s, pref) =>
  [...new Set(String(s ?? '').match(new RegExp(`\\b${pref}-\\d+\\b`, 'g')) ?? [])].sort(
    (a, b) => Number(a.split('-').pop()) - Number(b.split('-').pop()),
  );
const first = (s, re) => re.exec(s ?? '')?.[0] ?? null;
const isInt = (s) => /^\d+$/.test(s ?? '');
const leadInt = (s) => (/^\d+/.test(s ?? '') ? Number(/^\d+/.exec(s)[0]) : null);

const cr = read('docs/research/competitor-research.md');
const crl = cr.split('\n');
const pr = read('docs/research/ritm-feature-proposals.md');
const pl = read('docs/research/ritm-implementation-plan.md');
const tr = read('docs/research/ritm-execution-traceability.md');
const raw = read('docs/research/work/raw-features.md');
const state = JSON.parse(read('goals/ritm-feature-plan.state.json'));

// chapters, slots and headings of the research document
const chapters = [];
crl.forEach((l, i) => {
  const m = /^## Chapter (\d+)\. (.+)$/.exec(l);
  if (m) chapters.push({ n: Number(m[1]), name: m[2].trim(), line: i + 1 });
});
chapters.forEach((c, k) => {
  c.end = k + 1 < chapters.length ? chapters[k + 1].line - 1 : crl.length;
});
const slots = {};
crl.forEach((l, i) => {
  const m = /<!-- SLOT: ([\w-]+) (BEGIN|END) -->/.exec(l);
  if (m && m[1] !== 'name') (slots[m[1]] ??= {})[m[2].toLowerCase()] = i + 1;
});
const headings = [];
crl.forEach((l, i) => {
  const m = /^(#{2,5}) (.+)$/.exec(l);
  if (m) headings.push({ line: i + 1, level: m[1].length, text: m[2].trim() });
});

// raw rows
const rawrows = rows(raw, /^\| RAW-/).map(([, c]) => {
  const rid = c[0];
  const app = /RAW-([A-Z]+)-/.exec(rid)?.[1] ?? '';
  const shifted = /^[BE]\b/.test(c[1]) ? 0 : 1;
  const [sec, feat, tier, tags] = [c[1 + shifted], c[2 + shifted], c[3 + shifted], c[4 + shifted]];
  const src = c[c.length - 1];
  const ln = /(?:competitor-research\.md:|line )(\d+)/.exec(src);
  return { id: rid, app, section: sec, feature: feat, tier, tags, source: src, line: ln ? Number(ln[1]) : null };
});

// catalogue and implementation blocks
const catSec = section(cr, '<!-- SLOT: catalogue-features BEGIN -->', '<!-- SLOT: catalogue-features END -->');
const catalogue = [];
let area = null;
for (const l of catSec.split('\n')) {
  const m = /^### (13\.\d+) (.+)$/.exec(l);
  if (m) {
    area = m[2].trim();
    continue;
  }
  if (l.startsWith('| CAT-')) {
    const c = cells(l);
    catalogue.push({
      id: c[0],
      name: c[1],
      names: c[2],
      apps: c[3],
      rawIds: ids(c[4], 'RAW-[A-Z]+'),
      tags: c[5],
      area,
    });
  }
}
const implSec = section(
  cr,
  '<!-- SLOT: catalogue-implementation BEGIN -->',
  '<!-- SLOT: catalogue-implementation END -->',
);
const implementation = {};
let cur = null;
let fence = false;
for (const l of implSec.split('\n')) {
  if (l.startsWith('```')) {
    fence = !fence;
    continue;
  }
  if (fence) continue;
  const m = /^Catalogue feature: (CAT-\d+)/.exec(l);
  if (m) {
    cur = m[1];
    implementation[cur] = { rows: [], usersSay: '' };
    continue;
  }
  if (!cur) continue;
  if (l.startsWith('|') && !l.startsWith('| App') && !l.startsWith('| ---')) {
    const c = cells(l);
    if (c.length >= 8 && /RAW-/.test(c[1]))
      implementation[cur].rows.push({
        app: c[0],
        raw: ids(c[1], 'RAW-[A-Z]+'),
        behaviour: c[2],
        tier: c[3],
        platform: c[4],
        limits: c[5],
        firstSeen: c[6],
        source: c[7],
      });
  }
  if (l.startsWith('What users say:')) implementation[cur].usersSay = l.slice('What users say:'.length).trim();
  else if (implementation[cur].usersSay && !/^[|#-]/.test(l) && l.trim() && !l.startsWith('Catalogue feature'))
    implementation[cur].usersSay += ` ${l.trim()}`;
}

// entries
const tbl = section(pr, '## Proposal table', '\n## Summary');
const entries = new Map();
for (const [, c] of rows(tbl, /^\| PF-\d+ \|/)) {
  entries.set(c[0], {
    id: c[0],
    catalogueCell: c[1],
    catalogue: first(c[1], /CAT-\d+/),
    apps: c[2],
    domain: c[3],
    registerStatus: c[4],
    registerIds: ids(c[5], 'F'),
    scope: c[6],
    basis: c[7],
    implemented: c[8],
  });
}
const entSec = section(pr, '\n## Entries\n', '\n## Dependencies, conflicts and ADR marks');
for (const blk of entSec.split(/\n(?=#### PF-)/).slice(1)) {
  const m = /^#### (PF-\d+) (.+)/.exec(blk);
  const e = entries.get(m[1]);
  e.name = m[2].trim();
  const b = bullets(blk);
  e.bullets = b;
  e.effort = leadInt(b.Effort);
  const na = b['Needs ADR'] ?? '';
  e.needsAdr = /^`?yes/i.test(na) ? (/^`?yes,? cites/i.test(na) ? 'cites' : 'creates') : 'no';
  e.verify = (blk.match(/\[VERIFY/g) ?? []).length;
}
const scopeClass = (s) =>
  s.startsWith('selected')
    ? 'selected'
    : s.startsWith('mixed')
      ? 'mixed'
      : s.startsWith('not in register')
        ? 'not in register'
        : s.includes('nearest register row')
          ? 'nearest selected'
          : 'not selected';
for (const e of entries.values()) {
  e.name ??= '';
  e.bullets ??= {};
  e.effort ??= null;
  e.needsAdr ??= 'no';
  e.verify ??= 0;
  e.scopeClass = scopeClass(e.scope);
}

// dependency graph (S24)
const s24 = section(pl, '## Dependency graph (S24)', '## Target architecture');
for (const [, c] of rows(s24, /^\| PF-\d+ \| /)) {
  if (c.length >= 7 && entries.has(c[0])) {
    const e = entries.get(c[0]);
    e.layer = isInt(c[2]) ? Number(c[2]) : null;
    e.hard = ids(c[3], 'PF');
    e.neededBy = ids(c[4], 'PF');
    e.soft = ids(c[5], 'PF');
    e.reasons = c[6];
  }
}
for (const e of entries.values()) {
  e.hard ??= [];
  e.neededBy ??= [];
  e.soft ??= [];
  e.layer ??= null;
  e.reasons ??= '';
}

// early decisions (S25)
const s25 = section(pl, '## Target architecture and early decisions (S25)', '## ADR candidates (S26)');
const eds = s25
  .split(/\n(?=#### ED-)/)
  .slice(1)
  .map((blk) => {
    const m = /^#### (ED-\d+) (.+)/.exec(blk);
    const body = blk.slice(blk.indexOf('\n') + 1).split(/\n### /)[0];
    return { id: m[1], title: m[2].trim(), text: body.trim(), entries: ids(body, 'PF') };
  });

// ADR candidates (S26)
const s26 = section(pl, '## ADR candidates (S26)', '## Milestones (S27)');
// S26 holds two tables that start with a PA id: the candidates (9 cells) and the coverage summary (4 cells).
const pas = widths(
  rows(s26, /^\| PA-\d+ \| /).filter(([, c]) => c.length !== 4),
  9,
  'S26 ADR candidates',
).map((c) => ({
  id: c[0],
  question: c[1],
  options: c[2],
  evidence: c[3],
  entries: ids(c[4], 'PF'),
  earliest: c[5],
  milestone: first(c[6], /PM-\d+/) ?? c[6],
  owner: c[7],
  relation: c[8],
}));
const citedAdrs = widths(rows(s26, /^\| cited ADR-/), 3, 'S26 cited ADRs').map((c) => ({
  adr: c[0],
  count: c[1],
  entries: ids(c[2], 'PF'),
}));

// milestones (S27)
const s27 = section(pl, '## Milestones (S27)', '## Tasks (S28)');
const summary = Object.fromEntries(rows(s27, /^\| PM-\d+ \| /).map(([, c]) => [c[0], c]));
const labels = ['Prerequisites:', 'Exit criteria:', 'Tests', 'Quality gates', 'Risk:', 'Stop conditions'];
const milestones = s27
  .split(/\n(?=### PM-\d+ )/)
  .slice(1)
  .map((blk) => {
    const m = /^### (PM-\d+) (.+)/.exec(blk);
    const pid = m[1];
    const feats = widths(rows(blk, /^\| PF-\d+ \|/), 4, `S27 ${pid} entries`).map((c) => ({
      id: c[0],
      name: c[1],
      effort: isInt(c[2]) ? Number(c[2]) : null,
      scope: c[3],
    }));
    const secs = { intro: [] };
    let curSec = 'intro';
    for (const l of blk.split('\n').slice(1)) {
      const lab = labels.find((x) => l.startsWith(x));
      if (lab) {
        curSec = lab.replace(/:$/, '');
        secs[curSec] = [l];
        continue;
      }
      if (l.startsWith('| PF-') || l.startsWith('| PF id') || l.startsWith('| ---')) continue;
      secs[curSec].push(l);
    }
    const sections = Object.fromEntries(Object.entries(secs).map(([k, v]) => [k, v.join('\n').trim()]));
    return {
      id: pid,
      name: m[2].trim(),
      summary: summary[pid] ?? [],
      entries: feats,
      entryIds: feats.map((f) => f.id),
      effort: feats.reduce((s, f) => s + (f.effort ?? 0), 0),
      sections,
      gates: ids(sections['Quality gates'] ?? '', 'QG'),
      tests: ids(sections.Tests ?? '', 'T'),
    };
  });
const pfPm = {};
for (const ms of milestones) for (const f of ms.entryIds) pfPm[f] = ms.id;
for (const e of entries.values()) e.milestone = pfPm[e.id] ?? null;

// tasks (S28)
const s28 = section(pl, '## Tasks (S28)', '### Index: entry to tasks');
const tasks = [];
for (const m of s28.matchAll(/^##### (PT-\d+) (.+)\n((?:(?!##### |#### |### ).*\n?)*)/gm)) {
  const b = bullets(m[3]);
  const pf = first(b.Serves, /PF-\d+/);
  const st = /(As an? (?:client|trainer|visitor), I want.*)/.exec(b.Serves ?? '');
  const dep = b.Dependencies ?? '';
  tasks.push({
    id: m[1],
    title: m[2].trim(),
    entry: pf,
    milestone: pfPm[pf] ?? null,
    fields: b,
    effort: leadInt(b.Effort),
    story: st ? st[1] : '',
    depsPt: ids(dep, 'PT').filter((x) => x !== m[1]),
    depsPa: ids(dep, 'PA'),
    owner: [...new Set(dep.match(/\b(?:OD|OPEN|OA)-\d+\b/g) ?? [])].sort(),
    tests: ids(b.Tests ?? '', 'T'),
    po: ids(m[3], 'PO'),
    verify: (m[3].match(/\[VERIFY/g) ?? []).length,
  });
}
for (const e of entries.values()) e.tasks = [];
for (const t of tasks) if (t.entry && entries.has(t.entry)) entries.get(t.entry).tasks.push(t.id);

// risks and open questions (S29)
const s29 = pl.slice(pl.indexOf('## Risks and OPEN items (S29)'));
const risks = widths(rows(s29, /^\| PRK-\d+ \|/), 8, 'S29 risks').map((c) => ({
  id: c[0],
  risk: c[1],
  cause: c[2],
  effect: c[3],
  likelihood: c[4],
  mitigation: c[5],
  owner: c[6],
  existing: c[7],
}));
const questions = widths(rows(s29, /^\| PO-\d+ \|/), 7, 'S29 open questions').map((c) => ({
  id: c[0],
  question: c[1],
  why: c[2],
  options: c[3],
  owner: c[4],
  existing: c[5],
  neededBy: c[6],
  refs: { pf: ids(c[2], 'PF'), pa: ids(c[2], 'PA'), pt: ids(c[2], 'PT'), pm: ids(c[2], 'PM') },
}));

// traceability matrix and approval sheet (S31, S32)
const zip = (keys, c) => Object.fromEntries(keys.map((k, i) => [k, c[i]]));
const A = widths(rows(section(tr, '### A. Entry to tasks', '### B. Task to entry'), /^\| PF-\d+ \|/), 10, 'S31 A').map(
  (c) => zip(['entry', 'name', 'catalogue', 'source', 'milestone', 'tasks', 'pa', 'tests', 'gates', 'missing'], c),
);
const B = widths(rows(section(tr, '### B. Task to entry', '### Matrix script'), /^\| PT-\d+ \|/), 10, 'S31 B').map(
  (c) => zip(['task', 'title', 'milestone', 'entry', 'catalogue', 'story', 'pa', 'tests', 'gates', 'missing'], c),
);
const order = widths(
  rows(section(tr, '### 1. Order of owner decisions', '### 2. Entries'), /^\| \d+ \|/),
  6,
  'S32 order',
).map((c) => zip(['order', 'decision', 'kind', 'neededBy', 'entries', 'source'], c));
const sheetE = widths(
  rows(section(tr, '### 2. Entries (decision per entry)', '### 3. Tasks'), /^\| PF-\d+ \|/),
  8,
  'S32 entries',
).map((c) => zip(['entry', 'name', 'milestone', 'effort', 'scope', 'needsFirst', 'unblocks', 'decision'], c));
const sheetT = widths(
  rows(section(tr, '### 3. Tasks (decision per task)', '### Sheet script'), /^\| PT-\d+ \|/),
  8,
  'S32 tasks',
).map((c) => zip(['task', 'title', 'entry', 'milestone', 'effort', 'needsFirst', 'unblocks', 'decision'], c));
const checks = (p) =>
  widths(rows(read(p), /^\| (?!Check|---)/), 3, p).map((c) => ({ check: c[0], result: c[1], detail: c[2] }));

// The raw id prefix of each app chapter (work/raw-features.md ids RAW-<prefix>-nnn).
const RAW_PREFIX = { 2: 'SRL', 4: 'CV', 5: 'MERO', 6: 'AAHAR', 7: 'MFP', 8: 'YAZIO', 9: 'LOSEIT' };

// apps: chapter 1.2 list, chapter 11 identity and pricing, per-chapter sections and raw rows
const appList = widths(rows(section(cr, '### 1.2 The apps', '### 1.3'), /^\| (?!App \||---)/), 4, '1.2 apps').map(
  (c) => ({ short: c[0], line: c[1], chapter: Number(c[3]) }),
);
const identity = widths(
  rows(section(cr, '### 11.1 App identity', '### 11.2'), /^\| (?!App \||---)/),
  7,
  '11.1 identity',
).map((c) => zip(['app', 'publisher', 'appStore', 'googlePlay', 'web', 'platforms', 'regions'], c));
const pricing = widths(
  rows(section(cr, '### 11.2 Pricing and tiers', '<!-- SLOT: cross-app-tables END -->'), /^\| (?!App and tier|---)/),
  6,
  '11.2 pricing',
).map((c) => zip(['tier', 'price', 'period', 'includes', 'trial', 'source'], c));
// The chapter list, the identity table and the pricing rows name each app slightly differently ("Eat & Track",
// "Eat & Track (EAT & TRACK S.R.L.)", "Eat & Track, free"): they are joined on the chapter's short name as a prefix.
const sameApp = (short, text) => text.toLowerCase().startsWith(short.toLowerCase());
const apps = appList.map((a) => {
  const ch = chapters.find((c) => c.n === a.chapter);
  if (!ch) throw new Error(`1.2 apps: no chapter ${a.chapter} for ${a.short}`);
  const prefix = RAW_PREFIX[a.chapter];
  if (!prefix) throw new Error(`no raw id prefix for chapter ${a.chapter}`);
  const idRows = identity.filter(
    (r) =>
      sameApp(a.short, r.app) &&
      !appList.some((o) => o !== a && o.short.length > a.short.length && sameApp(o.short, r.app)),
  );
  if (idRows.length !== 1) throw new Error(`11.1 identity: ${idRows.length} rows match ${a.short}`);
  const idRow = idRows[0];
  const name = idRow.app;
  const sections = headings
    .filter((h) => h.line >= ch.line && h.line <= ch.end && h.level === 3)
    .map((h) => ({ line: h.line, text: h.text.replace(/^.*? — /, '') }));
  const cats = catalogue.filter((c) => c.rawIds.some((r) => r.startsWith(`RAW-${prefix}-`)));
  const areas = {};
  for (const c of cats) areas[c.area] = (areas[c.area] ?? 0) + 1;
  const pricingRows = pricing.filter(
    (p) =>
      sameApp(a.short, p.tier) &&
      !appList.some((o) => o !== a && o.short.length > a.short.length && sameApp(o.short, p.tier)),
  );
  const identityLine = a.line;
  return {
    id: prefix,
    name,
    short: a.short,
    chapter: a.chapter,
    line: ch.line,
    end: ch.end,
    identityLine,
    identity: idRow,
    pricing: pricingRows,
    sections,
    rawCount: rawrows.filter((r) => r.app === prefix).length,
    catalogueIds: cats.map((c) => c.id),
    areas,
  };
});

const unknownPrefix = [...new Set(rawrows.map((r) => r.app))].filter((p) => !Object.values(RAW_PREFIX).includes(p));
if (unknownPrefix.length) throw new Error(`raw rows with an unmapped app prefix: ${unknownPrefix.join(', ')}`);

const head = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { encoding: 'utf8' }).trim();
const verify = Object.fromEntries(
  Object.entries({
    research: 'docs/research/competitor-research.md',
    proposals: 'docs/research/ritm-feature-proposals.md',
    plan: 'docs/research/ritm-implementation-plan.md',
    traceability: 'docs/research/ritm-execution-traceability.md',
  }).map(([k, p]) => [k, (read(p).match(/\[VERIFY/g) ?? []).length]),
);
const entryList = [...entries.values()];
const dashboardDir = 'docs/research/dashboard';
const { packages } = JSON.parse(read(join(dashboardDir, 'workspace/delivery-packages.json')));
const uiEvidence = JSON.parse(read(join(dashboardDir, 'workspace/ui-evidence.json')));
const deliveryEvidence = Object.entries(uiEvidence).map(([id, { date, revision, screens }]) => {
  const item = packages.find((record) => record.id === id);
  if (!item) throw new Error(`UI evidence references unknown delivery item ${id}`);
  if (screens.length < 1 || screens.length > 3 || new Set(screens.map((screen) => screen.id)).size !== screens.length)
    throw new Error(`${id} must have one to three distinct UI screenshots`);
  const directory = `ui-evidence/${id.toLowerCase()}/${date}-${revision.slice(0, 7)}`;
  return {
    id,
    title: item.title,
    date,
    revision,
    screens: screens.map((screen) => {
      const path = `${directory}/${screen.id}.png`;
      readFileSync(join(dashboardDir, 'app/public', path));
      return { ...screen, path };
    }),
  };
});
// WS-18 and WS-19: the explicit PT→WP mapping and the verified-progress projection from the public ledgers.
const mapping = JSON.parse(read(MAPPING_PATH));
const appPackageIds = JSON.parse(read('docs/flow-07/work-packages.json')).map((p) => p.id);
const mappingErrors = validateMapping(mapping, {
  tasks: planTaskIds(pl),
  packages: new Set(appPackageIds),
  readSource: (p) => {
    try {
      return read(p);
    } catch {
      return null;
    }
  },
  readRevision: readGitRevision,
});
if (mappingErrors.length) throw new Error(`PT→WP mapping: ${mappingErrors.join('; ')}`);
// G-128: milestone exit evidence; only owner-approved entries reach the projection.
const milestoneEvidence = JSON.parse(read(MILESTONE_EVIDENCE_PATH));
const milestoneErrors = validateMilestoneEvidence(milestoneEvidence, {
  milestones: new Map(milestones.map(({ id, gates }) => [id, gates])),
});
if (milestoneErrors.length) throw new Error(`Milestone evidence: ${milestoneErrors.join('; ')}`);
const progress = projectProgress({
  tasks: tasks.map(({ id, title, milestone }) => ({ id, title, milestone })),
  milestones: milestones.map(({ id, name, gates }) => ({ id, name, gates })),
  mapping,
  app: { rows: parseLedger(read('docs/backlog.md'), /^WP-\d{3}$/), ids: appPackageIds },
  workspace: { rows: parseLedger(read(join(dashboardDir, 'workspace/backlog.md')), /^WS-\d{2}$/) },
  delivery: { rows: parseLedger(read(join(dashboardDir, 'workspace/delivery-backlog.md')), /^DP-\d{2}$/) },
  exitEvidence: exitEvidenceFrom(milestoneEvidence),
});
const plan = {
  meta: {
    generatedAt: new Date().toISOString().replace(/\.\d{3}Z$/, 'Z'),
    head,
    verify,
    counts: {
      apps: apps.length,
      chapters: chapters.length,
      raw: rawrows.length,
      catalogue: catalogue.length,
      entries: entryList.length,
      hardEdges: entryList.reduce((s, e) => s + e.hard.length, 0),
      softRelations: entryList.reduce((s, e) => s + e.soft.length, 0),
      ed: eds.length,
      pa: pas.length,
      milestones: milestones.length,
      tasks: tasks.length,
      taskEffort: tasks.reduce((s, t) => s + (t.effort ?? 0), 0),
      entryEffort: entryList.reduce((s, e) => s + (e.effort ?? 0), 0),
      risks: risks.length,
      questions: questions.length,
      sheetRows: sheetE.length + sheetT.length,
      orderRows: order.length,
    },
  },
  chapters,
  slots,
  apps,
  raw: rawrows,
  catalogue,
  implementation,
  entries: entryList,
  earlyDecisions: eds,
  adrCandidates: pas,
  citedAdrs,
  milestones,
  tasks,
  risks,
  questions,
  matrixA: A,
  matrixB: B,
  sheet: { order, entries: sheetE, tasks: sheetT },
  checks: { plan: checks('docs/research/work/plan-check.md'), final: checks('docs/research/work/final-check.md') },
  steps: state.steps,
  deliveryEvidence,
  progress,
};
const research = { head, lines: crl, headings };
const revision = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
const workspace = normalizeWorkspace(plan, revision);
// WS-17 / G-138: public readiness evidence from repository files at this revision only (owner decision 2026-12-14).
plan.readiness = readinessEvidence({
  revision,
  items: workspace.items,
  queue: workspace.queue,
  entries: entryList,
  selectedFeatures: new Set(JSON.parse(read('docs/flow-10/scope-manifest.json')).selected),
  mappedTasks: progress.mappedTasks,
});
const outDir = process.argv[2] ?? 'docs/research/dashboard/app/public/data';
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, 'plan.json'), JSON.stringify(plan));
writeFileSync(join(outDir, 'research.json'), JSON.stringify(research));
writeFileSync(join(outDir, 'workspace.json'), JSON.stringify(workspace));
console.log(JSON.stringify(plan.meta.counts));
console.log(`apps ${apps.map((a) => `${a.id}:${a.rawCount}/${a.pricing.length}`).join(' ')}; written to ${outDir}`);
