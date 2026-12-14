// WS-17 / G-138: public readiness evidence, built at data-build time from repository files only (owner decision
// 2026-12-14, "Repo ledgers at build time", the same way as the WS-19 progress projection). A readiness check becomes a
// verified pass or fail only where a repository source states it for that record, or through the owner-approved PT→WP
// mapping; every other check stays absent, which the dashboard shows as unknown (never false, never ready). Nothing is
// inferred from shared ids or matching text (D-WS-17). Every value carries the repository paths that state it; the
// revision is the snapshot revision. Read-only: nothing here writes a ledger, a status or planning state.
//
// What the repository supplies (and what it does not):
// - authorization: a proposal (PF) only, from its Scope cell in the proposal table, checked against the approved scope
//   manifest. "selected" on an entry that is wholly one register row ("in register") whose rows the manifest selects is
//   a pass; a cell that starts "not selected" is a fail whatever the entry's register status (partly covered, mixed
//   and not-in-register entries included), unless the cell is exactly "not selected" and the manifest selects every
//   register row of the entry (the sources disagree: unknown). A "selected" entry that is not wholly in register, and
//   every other kind, stays unknown.
// - decisionsResolved: a decision record (PA, PO, the scope gate) that the owner approval sheet lists in its "Order of
//   owner decisions" is an unresolved decision (fail). No source states that all decisions of any record are resolved.
// - hard and conditional prerequisites, keyed by the target record: a decision in that queue is unresolved (fail); a
//   task with an owner-approved mapping is met when the WS-19 projection verifies its completion and unmet when it is
//   verified not complete (its package's ledger row is not Done). Every other target stays unknown.
// - completionMapped: a task with an owner-approved explicit PT→WP mapping (pass). An unmapped task stays unknown.
// - stopConditionsCleared: no repository source states it for any record; it stays unknown.

import { MAPPING_PATH } from './mapping.mjs';

export const READINESS_SOURCES = {
  proposals: 'docs/research/ritm-feature-proposals.md',
  scope: 'docs/flow-10/scope-manifest.json',
  traceability: 'docs/research/ritm-execution-traceability.md',
  mapping: MAPPING_PATH,
  backlog: 'docs/backlog.md',
};

const { proposals, scope, traceability, mapping, backlog } = READINESS_SOURCES;

/**
 * The evidence document. `items` and `queue` come from the normalized snapshot; `entries` are the plan's proposals
 * ({ id, scope, registerStatus, registerIds }); `selectedFeatures` the scope manifest's selected F ids; `mappedTasks`
 * the WS-19 projection's mapped tasks ({ id, approval, completion }).
 */
export function readinessEvidence({ revision, items, queue, entries, selectedFeatures, mappedTasks }) {
  if (typeof revision !== 'string' || !/^[a-f0-9]{40}$/.test(revision)) throw new Error('invalid source revision');
  const keys = new Set(items.map((item) => item.key));
  /** @type {Record<string, Record<string, { value: boolean, sources: string[] }>>} */
  const records = {};
  const set = (key, check, value, sources) => {
    if (!keys.has(key)) return;
    (records[key] ??= {})[check] = { value, sources };
  };
  /** @type {Record<string, { value: boolean, sources: string[] }>} */
  const prerequisites = {};
  const target = (key, value, sources) => {
    if (keys.has(key)) prerequisites[key] = { value, sources };
  };

  for (const entry of entries) {
    const ids = entry.registerIds ?? [];
    const all = ids.length > 0 && ids.every((id) => selectedFeatures.has(id));
    if (entry.scope === 'selected' && entry.registerStatus === 'in register' && all) {
      set(`proposal:${entry.id}`, 'authorization', true, [proposals, scope]);
    } else if (/^not selected\b/.test(entry.scope) && !(entry.scope === 'not selected' && all)) {
      set(`proposal:${entry.id}`, 'authorization', false, [proposals, scope]);
    }
  }

  for (const row of queue) {
    set(row.key, 'decisionsResolved', false, [traceability]);
    target(row.key, false, [traceability]);
  }

  for (const task of mappedTasks) {
    if (task.approval !== 'owner-approved') continue;
    const key = `task:${task.id}`;
    set(key, 'completionMapped', true, [mapping]);
    if (task.completion === 'verified' || task.completion === 'not-complete') {
      target(key, task.completion === 'verified', [mapping, backlog]);
    }
  }

  return { revision, records, prerequisites };
}
