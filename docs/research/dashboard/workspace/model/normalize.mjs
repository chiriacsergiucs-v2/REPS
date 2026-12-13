// Read-only source normalization. No planning state, authorization or execution claims are produced here.
import { createHash } from 'node:crypto';

const PLAN = 'docs/research/ritm-implementation-plan.md';
const PROPOSALS = 'docs/research/ritm-feature-proposals.md';
const TRACE = 'docs/research/ritm-execution-traceability.md';
const RESEARCH = 'docs/research/competitor-research.md';
const RAW = 'docs/research/work/raw-features.md';

const collections = [
  ['entries', 'proposal', /^PF-\d+$/, [PROPOSALS, PLAN, TRACE]],
  ['tasks', 'task', /^PT-\d+$/, [PLAN, TRACE]],
  ['adrCandidates', 'decision', /^PA-\d+$/, [PLAN, TRACE]],
  ['questions', 'decision', /^PO-\d+$/, [PLAN, TRACE]],
  ['earlyDecisions', 'early-decision', /^ED-\d+$/, [PLAN]],
  ['risks', 'risk', /^PRK-\d+$/, [PLAN]],
  ['milestones', 'milestone', /^PM-\d+$/, [PLAN]],
  ['catalogue', 'catalogue', /^CAT-\d+$/, [RESEARCH]],
  ['raw', 'raw', /^RAW-[A-Z]+-\d+$/, [RAW, RESEARCH]],
];

// Sort object keys, but retain array order because source lists may encode meaning.
function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(
      Object.keys(value)
        .sort()
        .map((key) => [key, canonical(value[key])]),
    );
  }
  return value;
}

const fingerprint = (value) =>
  createHash('sha256')
    .update(JSON.stringify(canonical(value)))
    .digest('hex');
const flags = (value) => (JSON.stringify(value).match(/\[VERIFY/g) ?? []).length;

export function normalizeWorkspace(plan, revision) {
  if (typeof revision !== 'string' || !/^[a-f0-9]{40}$/.test(revision)) {
    throw new Error('invalid source revision');
  }
  const items = [];
  const byId = new Map();

  function add(raw, kind, paths) {
    const sourceId = raw.id;
    if (byId.has(sourceId)) throw new Error('duplicate source id ' + sourceId);
    const verificationFlags = typeof raw.verify === 'number' ? raw.verify : flags(raw);
    if (!Number.isSafeInteger(verificationFlags) || verificationFlags < 0) {
      throw new Error('invalid verification flags ' + sourceId);
    }
    const record = {
      key: kind + ':' + sourceId,
      sourceId,
      kind,
      title: raw.name ?? raw.title ?? raw.question ?? raw.risk ?? raw.feature ?? null,
      raw,
      provenance: { sourceId, paths, revision, fingerprint: fingerprint(raw) },
      verificationFlags,
      relationships: [],
    };
    byId.set(sourceId, record);
    items.push(record);
    return record;
  }

  for (const [collection, kind, pattern, paths] of collections) {
    if (!Array.isArray(plan[collection])) throw new Error('missing source collection ' + collection);
    for (const raw of plan[collection]) {
      if (!raw || typeof raw.id !== 'string' || !pattern.test(raw.id)) {
        throw new Error('invalid source identifier in ' + collection);
      }
      add(raw, kind, paths);
    }
  }

  function edge(item, kind, sourceId, sourcePath) {
    if (!sourceId) return;
    const targetKey = byId.get(sourceId)?.key ?? null;
    const exists = item.relationships.some(
      (e) => e.kind === kind && e.sourceId === sourceId && e.sourcePath === sourcePath,
    );
    if (exists) {
      return;
    }
    item.relationships.push({ kind, sourceId, targetKey, sourcePath });
  }

  const sheet = new Map();
  for (const row of [...plan.sheet.entries, ...plan.sheet.tasks]) {
    const id = row.task ?? row.entry;
    if (sheet.has(id) || !byId.has(id)) {
      throw new Error('invalid or duplicate approval sheet source ' + id);
    }
    sheet.set(id, row);
  }

  for (const item of items) {
    const raw = item.raw;
    const sheetRow = sheet.get(item.sourceId);
    const needsFirst = sheetRow?.needsFirst ?? '';
    const prerequisites = [...needsFirst.matchAll(/\b((?:PF|PT|PA|PO|OD|OPEN|OA)-\d+)(\*)?/g)];
    const conditional = new Set(prerequisites.filter((m) => m[2]).map((m) => m[1]));
    for (const id of raw.hard ?? []) {
      edge(item, conditional.has(id) ? 'conditional' : 'hard', id, PLAN);
    }
    for (const id of raw.soft ?? []) edge(item, 'soft', id, PLAN);
    for (const match of prerequisites) {
      edge(item, conditional.has(match[1]) ? 'conditional' : 'hard', match[1], TRACE);
    }
    if (item.kind === 'task') {
      edge(item, 'part-of', raw.entry, PLAN);
      for (const id of [...(raw.depsPt ?? []), ...(raw.depsPa ?? []), ...(raw.owner ?? [])]) {
        edge(item, conditional.has(id) ? 'conditional' : 'hard', id, PLAN);
      }
    }
    if (item.kind === 'proposal' || item.kind === 'task') {
      edge(item, 'milestone', raw.milestone, PLAN);
    }
    if (item.kind === 'proposal') {
      edge(item, 'catalogue', raw.catalogue, PROPOSALS);
      for (const id of raw.registerIds ?? []) edge(item, 'register-reference', id, PROPOSALS);
    }
    if (item.kind === 'catalogue') {
      for (const id of raw.rawIds ?? []) edge(item, 'raw-evidence', id, RESEARCH);
    }
    if (item.kind === 'milestone') {
      for (const id of raw.entryIds ?? []) edge(item, 'contains', id, PLAN);
    }
    if (item.kind === 'decision' || item.kind === 'early-decision') {
      for (const id of raw.entries ?? raw.refs?.pf ?? []) edge(item, 'affects', id, PLAN);
      for (const id of [...(raw.refs?.pt ?? []), ...(raw.refs?.pa ?? []), ...(raw.refs?.pm ?? [])]) {
        edge(item, 'affects', id, PLAN);
      }
    }
  }

  const queue = [];
  const seen = new Set();
  const positions = new Set();
  for (const row of plan.sheet.order) {
    if (typeof row.order !== 'string' || !/^\d+$/.test(row.order) || positions.has(row.order)) {
      throw new Error('invalid queue position');
    }
    positions.add(row.order);
    const { order, ...meaning } = row;
    let item;
    if (row.kind === 'Scope') {
      item = add({ id: 'scope-gate', title: row.decision, ...meaning }, 'decision', [TRACE]);
    } else {
      const match = /^(PA|PO)-\d+(?=:)/.exec(row.decision);
      const expectedKind = match?.[1] === 'PA' ? 'ADR candidate' : 'Proposed OPEN item';
      item = match && row.kind === expectedKind ? byId.get(match[0]) : undefined;
      if (!item || item.kind !== 'decision') throw new Error('unknown or ambiguous queue target');
    }
    if (seen.has(item.key)) throw new Error('duplicate queue identity ' + item.key);
    seen.add(item.key);
    queue.push({
      order,
      key: item.key,
      fingerprint: fingerprint({ meaning, source: item.provenance.fingerprint }),
      sourcePath: TRACE,
    });
  }

  return { schemaVersion: 1, revision, items, queue };
}
