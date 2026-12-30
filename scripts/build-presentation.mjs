#!/usr/bin/env node
// Builds the presentation page published at /REPS/dashboard/ (the technical dashboards live under
// /REPS/dashboard-technical/, .github/workflows/pages.yml). Usage: node scripts/build-presentation.mjs <out.html>.
// The page shows the delivery status (task counts per milestone and the web flows, owner decision 2026-12-30, which
// replaces the one of 2026-12-16 to show none), the four milestones, the design choices, a task-to-milestone picker, the
// theme picker and every drawn screen. The embedded data stays an allow-list of fields (task number, title, epic,
// milestone), never evidence or history; dropped tasks are not planned work and the tooling epics (HIDDEN_EPICS) are
// internal, so both are left out. tests/docs/presentation.test.mjs checks this.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { isMain } from './lib/is-main.mjs';
import { webFlows } from './lib/web-flows.mjs';

const TEMPLATE = 'scripts/presentation/page.template.html';
const DRAWINGS = 'docs/ui-inventory/drawings';
// Epics about internal tooling (owner answer 2026-12-16): their tasks say how the project is run, not what it builds.
export const HIDDEN_EPICS = new Set([192, 193]);
const THEME_ORDER = ['dark glass', 'dark solid', 'light glass', 'light solid'];

// Romanian one-line descriptions of the four milestones, translated from planning/milestones.json (the source text
// says what each stage holds; the part that tells what is already built is left out on purpose).
const MILESTONE_RO = {
  mvp: 'Fundația, funcțiile principale și consolidarea, plus extensiile de domeniu aprobate.',
  pilot:
    'Pregătirea lansării, publicarea în producție și pregătirea pilotului, inclusiv jurnalul de evenimente pentru măsurare.',
  v1: 'Funcții inspirate de competitori, fără bază legală pentru date de sănătate și fără dependențe de domenii amânate.',
  v2: 'Funcții care depind de baza legală pentru date de sănătate și de domeniile amânate (descoperire, comerț).',
};

const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'));

function milestones(root) {
  return readJson(`${root}/planning/milestones.json`)
    .milestones.map((m) => ({ id: m.id, name: m.name, order: m.order, desc: MILESTONE_RO[m.id] ?? '' }))
    .sort((a, b) => a.order - b.order);
}

function tasksAndEpics(root) {
  const epicTitle = new Map(readJson(`${root}/planning/epics.json`).epics.map((e) => [e.number, e.title]));
  const tasks = readJson(`${root}/planning/tasks.json`)
    .tasks.filter((t) => t.status !== 'dropped' && !HIDDEN_EPICS.has(t.epic))
    .map((t) => ({ n: t.number, t: t.title, e: t.epic, m: t.milestone }));
  const used = [...new Set(tasks.map((t) => t.e))].sort((a, b) => a - b);
  const epics = Object.fromEntries(used.map((n) => [n, epicTitle.get(n) ?? `Epic ${n}`]));
  return { tasks, epics };
}

// The register table of ADR-000: topic and decision only; status and confidence say how settled a decision is.
function adrs(root) {
  const rows = [];
  for (const line of readFileSync(`${root}/docs/adr/ADR-000-index.md`, 'utf8').split('\n')) {
    const cells = line.split('|').map((c) => c.trim());
    const id = /^\[(ADR-\d{3})\]/.exec(cells[1] ?? '')?.[1];
    if (id) rows.push({ id, topic: cells[2], decision: cells[5] });
  }
  return rows;
}

// Screen id -> the epics of its features (inventory.md lists the features of each screen). The page places a screen in
// the earliest milestone that has a task in one of those epics, so a task moved in the planner moves the screen too.
function screenEpics(root, epics) {
  const byFeature = new Map();
  for (const e of readJson(`${root}/planning/epics.json`).epics) {
    if (e.feature && epics[e.number]) byFeature.set(e.feature, [...(byFeature.get(e.feature) ?? []), e.number]);
  }
  const out = {};
  for (const line of readFileSync(`${root}/docs/ui-inventory/inventory.md`, 'utf8').split('\n')) {
    const cells = line.split('|').map((c) => c.trim());
    if (!/^UI-\d{3}$/.test(cells[1] ?? '')) continue;
    const found = (cells[5] ?? '').match(/F-\d{3}/g) ?? [];
    out[cells[1]] = [...new Set(found.flatMap((f) => byFeature.get(f) ?? []))].sort((a, b) => a - b);
  }
  return out;
}

function boards(root) {
  const canvas = readJson(`${root}/${DRAWINGS}/canvas.json`).boards;
  const list = Object.entries(canvas).map(([file, b], index) => {
    const parts = b.title.split(' · ');
    const id = /^UI-\d{3}$/.test(parts[0]) ? parts[0] : null;
    // The base file of a screen has no theme in its title: it is the dark glass drawing.
    const theme = /^(?:dark|light) (?:glass|solid)$/.test(parts.at(-1)) ? parts.pop() : 'dark glass';
    // A desktop drawing adds a third part, "desktop", after the screen name.
    if (!id || parts.length < 2 || parts.length > 3 || (parts.length === 3 && parts[2] !== 'desktop'))
      throw new Error(`Unexpected artboard title: ${b.title}`);
    const state = parts.slice(1).join(' · ');
    const html = readFileSync(`${root}/${DRAWINGS}/${file}`, 'utf8');
    const body = /<x-dc>([\s\S]*?)<\/x-dc>/.exec(html)?.[1];
    if (!body) throw new Error(`No <x-dc> body in ${file}`);
    const markup = body.replace(/<helmet>[\s\S]*?<\/helmet>/, '').trim();
    return { file, index, id, state, theme, markup };
  });
  list.sort((a, b) => a.id.localeCompare(b.id) || a.index - b.index);
  return list;
}

const escAttr = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

// The status section: written into the page at build time, so it needs no script and no data in the data block.
const STATUSES = [
  ['done', 'Gata'],
  ['partly done', 'Parțial'],
  ['in progress', 'În lucru'],
  ['todo', 'De făcut'],
];

function statusSection(root) {
  const tasks = readJson(`${root}/planning/tasks.json`).tasks.filter(
    (t) => t.status !== 'dropped' && !HIDDEN_EPICS.has(t.epic),
  );
  const row = (name, list) =>
    `<tr><th scope="row">${escAttr(name)}</th>` +
    STATUSES.map(([s]) => `<td>${list.filter((t) => t.status === s).length}</td>`).join('') +
    `<td>${list.length}</td></tr>`;
  const counts = milestones(root).map((m) =>
    row(
      m.name,
      tasks.filter((t) => t.milestone === m.id),
    ),
  );
  const { flows, missing, notReviewed } = webFlows(root);
  const table = (label, head, body) =>
    `<div class="pz-wrap" style="margin-bottom: 16px"><table class="pz-t" aria-label="${label}"><thead><tr>` +
    head.map((h) => `<th scope="col">${h}</th>`).join('') +
    `</tr></thead><tbody>${body}</tbody></table></div>`;
  return (
    table(
      'Stare pe etape',
      ['Etapa', ...STATUSES.map(([, label]) => label), 'Total'],
      counts.join('') + row('Toate', tasks),
    ) +
    '<h3 id="fluxuri">Fluxuri web</h3><p class="pz-note">Textele sunt în limba engleză, ca în sursă.</p>' +
    table(
      'Fluxuri web',
      ['Flux', 'Funcții', 'Stare'],
      flows
        .map(
          (f) =>
            `<tr><th scope="row">${escAttr(f.name)}</th><td>${escAttr(f.features)}</td><td>${escAttr(f.status)}</td></tr>`,
        )
        .join(''),
    ) +
    `<p class="pz-note">${escAttr(missing)}</p><p class="pz-note">${escAttr(notReviewed)}</p>`
  );
}

export function buildPresentation(root = '.') {
  const { tasks, epics } = tasksAndEpics(root);
  const bs = boards(root);
  const data = {
    milestones: milestones(root),
    epics,
    tasks,
    adrs: adrs(root),
    screenEpics: Object.fromEntries(
      Object.entries(screenEpics(root, epics)).filter(([id]) => bs.some((b) => b.id === id)),
    ),
    boards: bs.map(({ file, id, state, theme }) => ({ f: file, id, state, theme })),
    themeOrder: THEME_ORDER,
  };
  const templates = bs.map((b) => `<template data-f="${escAttr(b.file)}">${b.markup}</template>`).join('\n');
  const json = JSON.stringify(data).replace(/</g, '\\u003c');
  return readFileSync(`${root}/${TEMPLATE}`, 'utf8')
    .replace('<!--@@STATUS@@-->', () => statusSection(root))
    .replace('@@DATA@@', () => json)
    .replace('<!--@@TEMPLATES@@-->', () => templates);
}

if (isMain(import.meta.url)) {
  const out = process.argv[2];
  if (!out) {
    console.error('Usage: node scripts/build-presentation.mjs <out.html>');
    process.exit(2);
  }
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, buildPresentation());
  console.log(`Wrote ${out}`);
}
