#!/usr/bin/env node
// Builds the plan dashboard's data files.
// Usage: node docs/research/dashboard/build-data.mjs [outDir]   (run from the repository root; default outDir is
// docs/research/dashboard/app/public/data). Writes:
// - planning.json: the planning store (planning/*.json, planning/README.md) for the Milestones, Epic, Task, Questions
//   and Legal views. Source quotes are left out (the store keeps them whole); each record names its source files.
// - plan.json: the competitor research for the Competitors view (apps, raw rows, catalogue, how each app implements a
//   feature) and the proposal names the catalogue links to. Parsing contract: docs/research/chain-of-thought-guide.md
//   section 4.
// - research.json: the research document's lines and headings, loaded only by the source views.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { webFlows } from '../../../scripts/lib/web-flows.mjs';
import { readyTasks } from '../../../scripts/planning/ready.mjs';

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
const leadInt = (s) => (/^\d+/.test(s ?? '') ? Number(/^\d+/.exec(s)[0]) : null);

const cr = read('docs/research/competitor-research.md');
const crl = cr.split('\n');
const pr = read('docs/research/reps-feature-proposals.md');
const raw = read('docs/research/work/raw-features.md');

// chapters and headings of the research document
const chapters = [];
crl.forEach((l, i) => {
  const m = /^## Chapter (\d+)\. (.+)$/.exec(l);
  if (m) chapters.push({ n: Number(m[1]), name: m[2].trim(), line: i + 1 });
});
chapters.forEach((c, k) => {
  c.end = k + 1 < chapters.length ? chapters[k + 1].line - 1 : crl.length;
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

const zip = (keys, c) => Object.fromEntries(keys.map((k, i) => [k, c[i]]));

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
const generatedAt = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
const entryList = [...entries.values()];
const plan = {
  meta: {
    generatedAt,
    head,
    counts: {
      apps: apps.length,
      chapters: chapters.length,
      raw: rawrows.length,
      catalogue: catalogue.length,
      entries: entryList.length,
    },
  },
  chapters,
  apps,
  raw: rawrows,
  catalogue,
  implementation,
  // Only what the Competitors and research views show of a proposal; the planning store holds the rest (its epic).
  entries: entryList.map(({ id, name, catalogue: cat, basis, bullets }) => ({
    id,
    name,
    catalogue: cat,
    basis,
    bullets,
  })),
};
const research = { head, lines: crl, headings };

// The planning store (owner decision 2026-12-15): planning/README.md describes the records.
const EXCERPT = 400;
/** The first source quote, shortened: enough context for a list; the full text stays in the store. */
function excerpt(sources) {
  const first = (sources ?? [])[0];
  if (!first) return '';
  const text =
    typeof first.text === 'string' ? first.text : typeof first.json?.objective === 'string' ? first.json.objective : '';
  // A quoted table row reads as a sentence: no edge pipes, inner pipes as separators.
  const flat = text
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^\|\s*|\s*\|$/g, '')
    .replace(/\s+\|\s+/g, ' · ');
  return flat.length > EXCERPT ? `${flat.slice(0, EXCERPT - 1)}…` : flat;
}
const sourceFiles = (sources) => [...new Set((sources ?? []).map((x) => x.file))];
/** A history entry without the goal step's bookkeeping fields (needs, output, wp). */
const historyEntry = (h) => ({
  date: h.date ?? null,
  ...(h.goal ? { goal: h.goal } : {}),
  ...(h.note ? { note: h.note } : {}),
  ...(h.step
    ? {
        step: {
          id: h.step.id ?? null,
          step: h.step.step ?? '',
          status: h.step.status ?? '',
          evidence: h.step.evidence ?? null,
          notes: h.step.notes ?? null,
        },
      }
    : {}),
});
function buildPlanning(dir = 'planning') {
  const store = (name) => JSON.parse(read(join(dir, `${name}.json`)))[name];
  const milestones = store('milestones');
  const epics = store('epics');
  const tasks = store('tasks');
  const questions = store('questions');
  const legal = store('legal');
  const findingsPath = join(dir, 'legal-findings.json');
  const legalFindings = existsSync(findingsPath) ? JSON.parse(read(findingsPath)) : null;
  const epicSet = new Set(epics.map((e) => e.number));
  const milestoneSet = new Set(milestones.map((m) => m.id));
  for (const t of tasks) {
    if (!epicSet.has(t.epic)) throw new Error(`planning: task ${t.number} names unknown epic ${t.epic}`);
    if (!milestoneSet.has(t.milestone))
      throw new Error(`planning: task ${t.number} names unknown milestone ${t.milestone}`);
  }
  return {
    meta: { generatedAt, head },
    milestones: milestones
      .slice()
      .sort((a, b) => a.order - b.order)
      .map(({ id, name, order, description, was, sources }) => ({
        id,
        name,
        order,
        description,
        was,
        sourceFiles: sourceFiles(sources),
      })),
    epics: epics.map((e) => ({
      number: e.number,
      title: e.title,
      summary: e.summary ?? '',
      feature: e.feature ?? null,
      questions: e.questions ?? [],
      history: (e.history ?? []).map(historyEntry),
      was: e.was ?? [],
      sourceFiles: sourceFiles(e.sources),
    })),
    tasks: tasks.map((t) => ({
      number: t.number,
      title: t.title,
      epic: t.epic,
      alsoEpics: t.alsoEpics ?? [],
      milestone: t.milestone,
      status: t.status,
      needs: {
        questions: t.needs?.questions ?? [],
        tasks: t.needs?.tasks ?? [],
        legal: t.needs?.legal ?? [],
        acceptance: t.needs?.acceptance ?? [],
        tests: t.needs?.tests ?? [],
      },
      evidence: t.evidence ?? '',
      history: (t.history ?? []).map(historyEntry),
      was: t.was ?? [],
      excerpt: excerpt(t.sources),
      sourceFiles: sourceFiles(t.sources),
    })),
    questions: questions.map((q) => ({
      number: q.number,
      title: q.title,
      kind: q.kind,
      status: q.status,
      answer: q.answer ?? '',
      was: q.was ?? [],
      excerpt: excerpt(q.sources),
      sourceFiles: sourceFiles(q.sources),
    })),
    legal: legal.map((l) => ({
      number: l.number,
      title: l.title,
      status: l.status,
      was: l.was ?? [],
      excerpt: excerpt(l.sources),
      sourceFiles: sourceFiles(l.sources),
    })),
    legalFindings,
  };
}

const outDir = process.argv[2] ?? 'docs/research/dashboard/app/public/data';
mkdirSync(outDir, { recursive: true });
// REPS_PLANNING_DIR: another planning folder, for the data tests only.
// The map's inputs: what `pnpm plan:ready` lists now (D-515), what it would list once those are done, and the screens of
// the UI inventory with their features.
function buildMap({ tasks, questions }) {
  const ready = readyTasks({ tasks, questions }).map((t) => t.number);
  const done = new Set(ready);
  const after = tasks.map((t) => (done.has(t.number) ? { ...t, status: 'done' } : t));
  const next = readyTasks({ tasks: after, questions }).map((t) => t.number);
  const inventory = rows(read('docs/ui-inventory/inventory.md'), /^\| UI-\d+ \|/);
  const screens = widths(inventory, 10, 'ui inventory').map((c) => ({
    id: c[0],
    name: c[1],
    features: ids(c[4], 'F'),
    design: c[7],
    code: c[9],
  }));
  return { ready, next, screens };
}

const planning = buildPlanning(process.env.REPS_PLANNING_DIR || 'planning');
planning.map = buildMap(planning);
planning.web = webFlows();
writeFileSync(join(outDir, 'planning.json'), JSON.stringify(planning));
writeFileSync(join(outDir, 'plan.json'), JSON.stringify(plan));
writeFileSync(join(outDir, 'research.json'), JSON.stringify(research));
console.log(JSON.stringify(plan.meta.counts));
console.log(
  `planning: ${planning.milestones.length} milestones, ${planning.epics.length} epics, ${planning.tasks.length} tasks, ` +
    `${planning.questions.length} questions, ${planning.legal.length} legal items; written to ${outDir}`,
);
