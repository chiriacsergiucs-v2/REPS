#!/usr/bin/env node
// One-time migration of the frozen planning sources into the planning store (owner decision 2026-12-15,
// `planning/README.md`). Deterministic: the same sources always give the same files. It was run once to create
// `planning/*.json`; after that the store is edited directly, so a rerun refuses to overwrite it unless `--force`.
// `--out <dir>` writes elsewhere (used to compare a rerun with the committed store).
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { blocks as headingBlocks, bullets, cells, ids, read, readJson, rows } from './lib.mjs';

// A heading block as a record's own text: it stops where a nested record's heading starts, so a group heading (a
// milestone's task list, a proposal's group of plan tasks) does not repeat the records it contains.
const NESTED = /^#+ (?:WP|PT|PF|PM|ED|OD|OA|OPEN|G|LEG|WS|DP)-\d+\b/;
const blocks = (text, level, re) =>
  headingBlocks(text, level, re).map((b) => {
    const lines = b.text.split('\n');
    let end = lines.findIndex((l, i) => i > 0 && NESTED.test(l));
    if (end === -1) end = lines.length;
    while (end > 1 && lines[end - 1].trim() === '') end--;
    return { ...b, text: lines.slice(0, end).join('\n') };
  });

const args = process.argv.slice(2);
const outDir = args.includes('--out') ? args[args.indexOf('--out') + 1] : 'planning';
if (outDir === 'planning' && existsSync('planning/tasks.json') && !args.includes('--force')) {
  console.error('planning/tasks.json exists: the store is canonical now. Use --out <dir> to compare a rerun.');
  process.exit(1);
}

const F = {
  plan: 'docs/research/ritm-implementation-plan.md',
  proposals: 'docs/research/ritm-feature-proposals.md',
  wpJson: 'docs/flow-07/work-packages.json',
  wpMd: 'docs/flow-07/work-packages.md',
  backlog: 'docs/backlog.md',
  gaps: 'docs/gaps.md',
  gapsArchive: 'docs/gaps-archive.md',
  gapRegister: 'docs/flow-01/gap-register.md',
  roadmap: 'docs/flow-07/roadmap.md',
  envOps: 'docs/flow-06/environments-and-operations.md',
  decisions: 'docs/flow-03/decisions.md',
  dataModel: 'docs/flow-04/data-model.md',
  ownerDecisions: 'docs/flow-10/owner-decisions.md',
  adrIndex: 'docs/flow-04/adr/ADR-000-index.md',
  legal: 'docs/flow-06/legal-and-privacy.md',
  features: 'docs/flow-02/features.json',
  wsJson: 'docs/research/dashboard/workspace/work-packages.json',
  wsBacklog: 'docs/research/dashboard/workspace/backlog.md',
  dpJson: 'docs/research/dashboard/workspace/delivery-packages.json',
  dpBacklog: 'docs/research/dashboard/workspace/delivery-backlog.md',
  ptWp: 'docs/research/dashboard/workspace/pt-wp-mapping.json',
};
const GOALS = ['ritm-feature-plan', 'no-input-chains', 'ritm-app', 'ritm-pf-full', 'workspace-next5', 'workspace-exec'];
const GOAL_FILES_WITHOUT_STATE = ['ritm-v1-flow', 'competitor-features'];
const TODAY = '2026-12-15';

// Items of a legal or privacy nature (inventory of 2026-12-15): they become legal items, never questions.
const LEGAL_IDS = [
  'OD-5',
  'OA-13',
  'OA-17',
  'OPEN-314',
  'OPEN-317',
  'OPEN-403',
  'PA-012',
  'PO-005',
  'PO-006',
  'PO-008',
  'PO-048',
  'PO-060',
  'PO-061',
  'PO-065',
  'PRK-006',
  'PRK-013',
  'PRK-017',
  'PRK-018',
];

const src = Object.fromEntries(Object.entries(F).map(([k, f]) => [k, f.endsWith('.json') ? null : read(f)]));
const line = (file, text) => ({ file, text });
const short = (s, n = 160) => {
  const t = s.replace(/\*\*/g, '').replace(/\s+/g, ' ').trim();
  return t.length > n ? t.slice(0, n - 1).trimEnd() + '…' : t;
};

// ---------- milestones ----------
const MILESTONES = [
  {
    id: 'mvp',
    name: 'MVP',
    order: 1,
    description:
      'The app as built: foundation, features and hardening, the approved scope extensions and the plan dashboard.',
  },
  {
    id: 'pilot',
    name: 'Pilot',
    order: 2,
    description:
      'Release preparation, production deployment and pilot readiness, including the pilot measurement event log.',
  },
  {
    id: 'v1',
    name: 'V1',
    order: 3,
    description: 'Competitor-inspired features with no health-data basis or deferred-domain dependency.',
  },
  {
    id: 'v2',
    name: 'V2',
    order: 4,
    description: 'Features behind the health-data basis and the deferred domains (discovery, commerce).',
  },
].map((m) => ({ ...m, was: [], sources: [] }));
const msOfPM = (pm) => (pm === 'PM-01' ? 'mvp' : Number(pm.slice(3)) <= 6 ? 'v1' : 'v2');
const msOfPhase = (phase) => (phase >= 5 ? 'pilot' : 'mvp');
const milestone = (id) => MILESTONES.find((m) => m.id === id);

for (const b of blocks(src.plan, 3, /^### (PM-\d+) (.*)$/)) {
  const m = milestone(msOfPM(b.id));
  m.sources.push(line(F.plan, b.text));
  if (m.was.includes(b.id)) continue;
  m.was.push(b.id);
  for (const r of rows(src.plan, new RegExp(b.id))) m.sources.push(line(F.plan, r.line));
}

// ---------- registries ----------
const epics = [];
const tasks = [];
const questions = [];
const legal = [];
const owner = new Map(); // old id -> record
const claim = (rec, id) => {
  if (owner.has(id) && owner.get(id) !== rec) throw new Error(`${id} claimed twice`);
  owner.set(id, rec);
  if (!rec.was.includes(id)) rec.was.push(id);
};
const newEpic = (title, summary, extra = {}) => {
  const e = {
    number: epics.length + 1,
    title,
    summary,
    feature: null,
    questions: [],
    history: [],
    was: [],
    sources: [],
    ...extra,
  };
  epics.push(e);
  return e;
};

// ---------- epics: register features, then proposals ----------
const features = readJson(F.features);
const epicOfFeature = new Map();
for (const f of features) {
  const e = newEpic(f.name, f.outcome ?? '', { feature: f.id });
  claim(e, f.id);
  epicOfFeature.set(f.id, e);
}
const pfRows = new Map(
  rows(src.proposals, /PF-\d+/)
    .filter((r) => r.cells.length === 9)
    .map((r) => [r.id, r]),
);
const pfBlocks = new Map(blocks(src.proposals, 4, /^#### (PF-\d+) (.*)$/).map((b) => [b.id, b]));
const epicOfPF = new Map();
for (const [id, r] of [...pfRows].sort(([a], [b]) => a.localeCompare(b))) {
  const status = r.cells[4];
  const fids = ids(r.cells[5], 'F');
  const name = r.cells[1].replace(/^CAT-\d+\s+/, '').replace(/^new, beyond the competition$/, '');
  const block = pfBlocks.get(id);
  let e;
  if (status === 'in register' && fids.length === 1 && epicOfFeature.has(fids[0])) e = epicOfFeature.get(fids[0]);
  else {
    const title = block?.title || name || id;
    const expl = block ? (bullets(block.text)['Plain explanation'] ?? '') : '';
    e = newEpic(title, short(expl, 400));
  }
  claim(e, id);
  e.sources.push(line(F.proposals, r.line));
  if (block) e.sources.push(line(F.proposals, block.text));
  epicOfPF.set(id, e);
}
const SYN = {
  platform: newEpic(
    'Platform and tooling',
    'Foundation, repository, CI, release and operations work that serves no single feature.',
  ),
  dashboard: newEpic('Plan dashboard', 'The plan dashboard ("command center") under docs/research/dashboard.'),
  planning: newEpic(
    'Planning and research',
    'Competitor research, the feature plan and the goal runs that produced and executed it.',
  ),
  legal: newEpic('Legal compliance', 'Fix tasks created by the on-demand legal check (`pnpm legal:check`).'),
};

// ---------- questions and legal items ----------
const newQuestion = (title, kind) => {
  const q = { number: questions.length + 1, title, kind, status: 'open', answer: null, was: [], sources: [] };
  questions.push(q);
  return q;
};
const newLegal = (title, number) => {
  const l = {
    number: number ?? Math.max(29, ...legal.map((x) => x.number)) + 1,
    title,
    status: 'open',
    was: [],
    sources: [],
  };
  legal.push(l);
  return l;
};
for (const r of rows(src.legal, /LEG-\d+/)) {
  const l = newLegal(short(r.cells[1]), Number(r.id.slice(4)));
  l.status = /OPEN/.test(r.cells[3]) ? 'open' : 'recorded';
  claim(l, r.id);
  l.sources.push(line(F.legal, r.line));
}
const ensure = (id, title, kind) => {
  if (owner.has(id)) return owner.get(id);
  const rec = LEGAL_IDS.includes(id) ? newLegal(title) : newQuestion(title, kind);
  claim(rec, id);
  return rec;
};
const addSource = (id, file, text) => owner.get(id).sources.push(line(file, text));

for (const r of rows(src.adrIndex, /OD-\d+/)) {
  ensure(r.id, short(r.cells[2]), 'decision');
  addSource(r.id, F.adrIndex, r.line);
}
for (const r of rows(src.ownerDecisions, /OD-\d+/)) addSource(r.id, F.ownerDecisions, r.line);
for (const r of rows(src.decisions, /OPEN-\d+/)) {
  ensure(r.id, short(r.cells[1]), 'decision');
  addSource(r.id, F.decisions, r.line);
}
for (const r of rows(src.dataModel, /OPEN-\d+/)) {
  ensure(r.id, short(r.cells[1]), 'decision');
  addSource(r.id, F.dataModel, r.line);
}
for (const r of rows(src.ownerDecisions, /OPEN-\d+/)) addSource(r.id, F.ownerDecisions, r.line);
for (const r of rows(src.roadmap, /OA-\d+/)) {
  ensure(r.id, short(r.cells[1]), 'action');
  addSource(r.id, F.roadmap, r.line);
}
for (const r of rows(src.envOps, /OA-\d+/)) {
  ensure(r.id, short(r.cells[1]), 'action');
  addSource(r.id, F.envOps, r.line);
}
for (const r of rows(src.plan, /PA-\d+/)) {
  ensure(r.id, short(r.cells[1]), 'decision');
  addSource(r.id, F.plan, r.line);
}
for (const b of blocks(src.plan, 4, /^#### (ED-\d+) (.*)$/)) {
  ensure(b.id, b.title, 'decision');
  addSource(b.id, F.plan, b.text);
}
for (const r of rows(src.plan, /PO-\d+/)) {
  const overlap = ids(r.cells[5] ?? '', 'OPEN');
  if (overlap.length === 1 && owner.has(overlap[0])) {
    claim(owner.get(overlap[0]), r.id);
    addSource(r.id, F.plan, r.line);
  } else {
    ensure(r.id, short(r.cells[1]), 'decision');
    addSource(r.id, F.plan, r.line);
  }
}
for (const r of rows(src.plan, /PRK-\d+/)) {
  ensure(r.id, short(r.cells[1]), 'risk');
  addSource(r.id, F.plan, r.line);
}
for (const r of rows(src.gapRegister, /GAP-\d+/)) {
  ensure(r.id, short(r.cells[2]), 'decision');
  addSource(r.id, F.gapRegister, r.line);
}

// Owner answers written in the goal files ("### Owner answers" list items naming question ids before the colon).
for (const g of [...GOALS, ...GOAL_FILES_WITHOUT_STATE]) {
  const file = `goals/${g}.md`;
  const text = read(file);
  const sec = text.match(/### Owner answers[^\n]*\n([\s\S]*?)(?=\n### |\n## |$)/);
  if (!sec) continue;
  const items = sec[1].split('\n').reduce((acc, l) => {
    if (l.startsWith('- ')) acc.push(l);
    else if (acc.length && /^ {2,}\S/.test(l)) acc[acc.length - 1] += '\n' + l;
    return acc;
  }, []);
  for (const item of items) {
    const head = item.split(':')[0];
    for (const id of head.match(/\b(?:PA|PO|OD|OA|OPEN|ED|PRK)-\d+\b/g) ?? []) {
      const rec = owner.get(id);
      if (!rec) continue;
      rec.sources.push(line(file, item));
      if ('answer' in rec) {
        rec.answer = rec.answer ? `${rec.answer}\n${item.slice(2)}` : item.slice(2);
        rec.status = 'answered';
      }
    }
  }
}
const ANSWERED =
  /\*\*(Resolved|Answered|Accepted|Decided|Closed)|Accepted by the owner|Answered by the owner|Decided by the owner|answered by the owner|Decided 20\d\d|Resolved 20\d\d/;
const PARTLY = /in part\b|freeze open|remains? open/;
for (const q of questions) {
  if (q.status !== 'open' || q.kind !== 'decision') continue;
  const said = q.sources.filter((s) => ANSWERED.test(s.text));
  if (!said.length) continue;
  // The answer is the bold resolution text, verbatim; a partial answer is recorded and the question stays open.
  const bold = [
    ...new Set(
      said
        .flatMap((s) => s.text.match(/\*\*[^*]+\*\*/g) ?? [])
        .filter((b) => (ANSWERED.test(b) || /owner/.test(b)) && b.length > 40),
    ),
  ];
  q.answer = q.answer ?? (bold.length ? bold.join('\n') : said.map((s) => s.text).join('\n'));
  if (!said.some((s) => PARTLY.test(s.text))) q.status = 'answered';
}

// ---------- tasks ----------
const newTask = (title, epic, ms, status) => {
  const t = {
    number: tasks.length + 1,
    title,
    epic: epic.number,
    milestone: ms,
    status,
    needs: { questions: [], tasks: [], legal: [], acceptance: [], tests: [] },
    evidence: '',
    history: [],
    was: [],
    sources: [],
  };
  tasks.push(t);
  return t;
};
const STATUS = {
  Done: 'done',
  'Partially done': 'partly done',
  'In progress': 'in progress',
  'Not started': 'todo',
  Blocked: 'todo',
  Open: 'todo',
  Dropped: 'dropped',
};
const pendingNeeds = []; // [task, text] resolved after every record exists

const wpJson = readJson(F.wpJson);
const wpTitle = new Map(
  rows(src.wpMd, /WP-\d+/)
    .filter((r) => r.cells.length === 8)
    .map((r) => [r.id, r]),
);
const wpSection = new Map(blocks(src.wpMd, 4, /^#### (WP-\d+) (.*)$/).map((b) => [b.id, b]));
const backlog = new Map(rows(src.backlog, /WP-\d+/).map((r) => [r.id, r]));
for (const wp of wpJson) {
  const reg = wpTitle.get(wp.id);
  const bl = backlog.get(wp.id);
  const epic = wp.featureIds.length ? (epicOfFeature.get(wp.featureIds[0]) ?? SYN.platform) : SYN.platform;
  const t = newTask(
    reg ? reg.cells[2] : wp.objective,
    epic,
    msOfPhase(wp.phase),
    bl ? (STATUS[bl.cells[2]] ?? 'todo') : 'todo',
  );
  claim(t, wp.id);
  t.evidence = bl ? bl.cells[3] : '';
  t.sources.push({ file: F.wpJson, json: wp });
  if (reg) t.sources.push(line(F.wpMd, reg.line));
  if (wpSection.has(wp.id)) t.sources.push(line(F.wpMd, wpSection.get(wp.id).text));
  if (bl) t.sources.push(line(F.backlog, bl.line));
  t.needs.acceptance.push(...wp.acceptance.map((ref) => ({ ref })));
  t.needs.tests.push(...wp.tests);
  pendingNeeds.push([t, [...wp.dependsOn, ...wp.blockedBy].join(' ')]);
  t.alsoEpics = wp.featureIds
    .slice(1)
    .map((f) => epicOfFeature.get(f)?.number)
    .filter(Boolean);
}

const ptWp = new Map(readJson(F.ptWp).mappings.map((m) => [m.task, m]));
const ptBlocks = [];
for (const b of blocks(src.plan, 5, /^##### (PT-\d+) (.*)$/)) ptBlocks.push(b);
const pmAt = [...src.plan.split('\n').entries()]
  .filter(([, l]) => /^### PM-\d+ tasks/.test(l))
  .map(([i, l]) => [i, l.match(/PM-\d+/)[0]]);
const pfAt = [...src.plan.split('\n').entries()]
  .filter(([, l]) => /^#### PF-\d+ /.test(l))
  .map(([i, l]) => [i, l.match(/PF-\d+/)[0]]);
const last = (arr, i) => arr.filter(([at]) => at < i).at(-1)?.[1];
for (const b of ptBlocks) {
  const pm = last(pmAt, b.start);
  const f = bullets(b.text);
  const pf = ids(f.Serves ?? '', 'PF')[0] ?? last(pfAt, b.start);
  const mapped = ptWp.get(b.id);
  let t;
  if (mapped && owner.has(mapped.package)) {
    t = owner.get(mapped.package);
    t.sources.push({ file: F.ptWp, json: mapped });
  } else {
    const epic = epicOfPF.get(pf) ?? SYN.planning;
    t = newTask(b.title, epic, pf === 'PF-099' ? 'pilot' : msOfPM(pm), 'todo');
  }
  claim(t, b.id);
  t.sources.push(line(F.plan, b.text));
  if (f['Acceptance criteria']) t.needs.acceptance.push({ text: f['Acceptance criteria'] });
  t.needs.tests.push(...ids(f.Tests ?? '', 'T').filter((x) => !t.needs.tests.includes(x)));
  pendingNeeds.push([t, f.Dependencies ?? '']);
}

const gapRows = [
  ...rows(src.gaps, /G-\d+/).map((r) => [F.gaps, r]),
  ...rows(src.gapsArchive, /G-\d+/).map((r) => [F.gapsArchive, r]),
];
for (const [file, r] of gapRows) {
  const wpId = ids(r.line, 'WP')[0];
  const wp = wpId && owner.get(wpId);
  const fid = ids(r.cells[1], 'F')[0];
  const epic = wp ? epics[wp.epic - 1] : (fid && epicOfFeature.get(fid)) || SYN.platform;
  const t = newTask(short(r.cells[1]), epic, wp ? wp.milestone : 'mvp', STATUS[r.cells[5]] ?? 'todo');
  claim(t, r.id);
  t.evidence = r.cells[6];
  t.sources.push(line(file, r.line));
  pendingNeeds.push([t, `${r.cells[2]} ${r.cells[3]}`]);
}

const RETIRED = 'Plan dashboard workspace pages removed by owner decision 2026-12-15; replaced by the planning views.';
const wsBacklog = new Map(rows(src.wsBacklog, /WS-\d+/).map((r) => [r.id, r]));
for (const p of readJson(F.wsJson).packages) {
  const bl = wsBacklog.get(p.id);
  const st = bl ? (STATUS[bl.cells[2]] ?? 'todo') : 'todo';
  const t = newTask(p.title, SYN.dashboard, 'mvp', st === 'done' ? 'done' : 'dropped');
  claim(t, p.id);
  t.evidence = bl ? bl.cells[3] : '';
  t.sources.push({ file: F.wsJson, json: p });
  if (bl) t.sources.push(line(F.wsBacklog, bl.line));
  t.needs.acceptance.push(...p.acceptance.map((ref) => ({ ref })));
  t.needs.tests.push(...p.tests);
  if (st !== 'done')
    t.history.push({ date: TODAY, note: `${RETIRED} Status before: ${bl?.cells[2] ?? 'not recorded'}.` });
  pendingNeeds.push([t, p.dependsOn.join(' ')]);
}
const dpBacklog = new Map(rows(src.dpBacklog, /DP-\d+/).map((r) => [r.id, r]));
for (const p of readJson(F.dpJson).packages) {
  const bl = dpBacklog.get(p.id);
  const st = bl ? (STATUS[bl.cells[2]] ?? 'todo') : 'todo';
  const t = newTask(p.title, SYN.dashboard, 'mvp', st === 'done' ? 'done' : 'dropped');
  claim(t, p.id);
  t.evidence = bl ? bl.cells[3] : '';
  t.sources.push({ file: F.dpJson, json: p });
  if (bl) t.sources.push(line(F.dpBacklog, bl.line));
  if (st !== 'done')
    t.history.push({ date: TODAY, note: `${RETIRED} Status before: ${bl?.cells[2] ?? 'not recorded'}.` });
  pendingNeeds.push([t, [...p.originals, ...p.dependsOn].join(' ')]);
}

// ---------- needs ----------
const refOf = (id) => owner.get(id);
for (const [t, text] of pendingNeeds) {
  for (const id of text.match(/\b(?:WP|PT|G|WS|DP|PA|PO|PRK|ED|OD|OA|OPEN|GAP)-\d+\b/g) ?? []) {
    const r = refOf(id);
    if (!r || r === t) continue;
    const list = tasks.includes(r)
      ? t.needs.tasks
      : questions.includes(r)
        ? t.needs.questions
        : legal.includes(r)
          ? t.needs.legal
          : null;
    if (list && !list.includes(r.number)) list.push(r.number);
  }
}
// A proposed question names the plan tasks it blocks: link it to them as well.
for (const r of rows(src.plan, /PO-\d+/)) {
  const rec = owner.get(r.id);
  for (const pt of ids(r.cells[2] ?? '', 'PT')) {
    const t = owner.get(pt);
    if (!t) continue;
    const list = questions.includes(rec) ? t.needs.questions : t.needs.legal;
    if (!list.includes(rec.number)) list.push(rec.number);
  }
}
// Epic-level questions: an early decision or ADR candidate names the proposals it affects.
for (const q of [...questions, ...legal])
  for (const s of q.sources)
    if (s.file === F.plan && /^(\| PA-|#### ED-)/.test(s.text))
      for (const pf of ids(s.text, 'PF')) {
        const e = epicOfPF.get(pf);
        if (e && !e.questions.includes(q.number) && questions.includes(q)) e.questions.push(q.number);
      }

// ---------- goal runs: every step lands once, as history ----------
const goalTask = new Map();
for (const g of GOALS) {
  const state = readJson(`goals/${g}.state.json`);
  for (const step of state.steps) {
    const entry = { date: step.date ?? null, goal: g, step: step };
    const target =
      owner.get(step.id) ??
      (step.wp && owner.get(step.wp)) ??
      owner.get((step.step.match(/\b(?:WS|G|WP|PT)-\d+\b/) ?? [])[0]);
    if (target) {
      target.history.push(entry);
      if (g === 'ritm-pf-full' && step.status === 'done' && tasks.includes(target) && target.status === 'todo') {
        target.status = 'done';
        target.evidence = target.evidence || step.evidence;
      }
      continue;
    }
    if (!goalTask.has(g)) {
      const head = read(`goals/${g}.md`).split('\n')[0];
      const t = newTask(`Goal run: ${head.replace(/^# (Goal: )?/, '')}`, SYN.planning, 'mvp', 'todo');
      t.sources.push(line(`goals/${g}.md`, head));
      goalTask.set(g, t);
    }
    goalTask.get(g).history.push(entry);
  }
}
for (const t of goalTask.values()) {
  const st = t.history.map((h) => h.step.status);
  t.status = st.every((s) => s === 'done') ? 'done' : st.some((s) => s === 'done') ? 'partly done' : 'todo';
}

// ---------- completeness sweep ----------
// Every table row and heading block in a source file whose first cell or heading names a migrated id is kept as a
// source of that id's record, so nothing written about an item is left behind (rows in secondary tables included).
const SWEEP = [
  F.plan,
  F.proposals,
  F.wpMd,
  F.backlog,
  F.gaps,
  F.gapsArchive,
  F.gapRegister,
  F.roadmap,
  F.envOps,
  F.decisions,
  F.dataModel,
  F.ownerDecisions,
  F.adrIndex,
  F.legal,
  F.wsBacklog,
  F.dpBacklog,
];
const ID = /^(?:WP|PT|PF|PM|PA|PO|PRK|ED|OD|OA|OPEN|G|GAP|LEG|WS|DP)-\d+$/;
for (const file of SWEEP) {
  const text = read(file);
  const has = (rec, t) => rec.sources.some((s) => s.file === file && s.text !== undefined && s.text.includes(t));
  for (const l of text.split('\n')) {
    if (!l.startsWith('| ')) continue;
    const first = cells(l)[0];
    const rec = ID.test(first) && owner.get(first);
    if (rec && !has(rec, l)) rec.sources.push(line(file, l));
  }
  for (const level of [3, 4, 5])
    for (const b of blocks(text, level, /^#+ ((?:WP|PT|PF|PM|ED|OD|OA|OPEN|G|LEG|WS|DP)-\d+)\b(.*)$/)) {
      const rec = owner.get(b.id);
      if (rec && !has(rec, b.text)) rec.sources.push(line(file, b.text));
    }
}

// ---------- write ----------
mkdirSync(outDir, { recursive: true });
const write = (name, data) => writeFileSync(`${outDir}/${name}`, JSON.stringify(data, null, 2) + '\n');
write('milestones.json', { milestones: MILESTONES });
write('epics.json', { epics });
write('tasks.json', { tasks });
write('questions.json', { questions });
write('legal.json', { legal: legal.sort((a, b) => a.number - b.number) });

// The frozen sources and their digests: the check fails if one changes after the restructure.
const FROZEN = [
  F.plan,
  F.proposals,
  'docs/research/ritm-execution-traceability.md',
  F.wpJson,
  F.wpMd,
  F.backlog,
  F.gaps,
  F.gapsArchive,
  F.gapRegister,
  F.roadmap,
  F.decisions,
  F.ownerDecisions,
  F.legal,
  F.wsJson,
  F.wsBacklog,
  F.dpJson,
  F.dpBacklog,
  F.ptWp,
  'docs/research/dashboard/workspace/milestone-evidence.json',
  ...GOALS.flatMap((g) => [`goals/${g}.md`, `goals/${g}.state.json`]),
  ...GOAL_FILES_WITHOUT_STATE.map((g) => `goals/${g}.md`),
];
const digest = (f) => createHash('sha256').update(read(f)).digest('hex');
write('frozen.json', { frozenOn: TODAY, files: Object.fromEntries(FROZEN.sort().map((f) => [f, digest(f)])) });

console.log(
  `planning: ${MILESTONES.length} milestones, ${epics.length} epics, ${tasks.length} tasks, ${questions.length} questions, ` +
    `${legal.length} legal items; ${owner.size} old ids migrated`,
);
