// G-128: the repository source for plan milestone exit evidence (owner decision 2026-12-14, "New milestone file").
// A milestone (PM-01 to PM-10) has exit evidence only when an entry records a verifiable reference for its exit
// criteria and for every quality gate the plan lists for it, and the owner has approved that entry. Pending entries are
// validated but never feed the progress projection. Used by scripts/check-workspace-traceability.mjs and build-data.mjs.

import { hasReference } from './progress.mjs';

export const MILESTONE_EVIDENCE_PATH = 'docs/research/dashboard/workspace/milestone-evidence.json';
const TOP_KEYS = ['milestones', 'revision', 'schemaVersion'];
const ENTRY_KEYS = ['approval', 'exit', 'gates', 'milestone', 'recordedBy'];

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const keys = (value) =>
  value && typeof value === 'object' && !Array.isArray(value) ? Object.keys(value).sort() : null;
const text = (value) => typeof value === 'string' && value.trim().length > 0;

/** The plan's milestones and the quality gates each lists (`## Milestones (S27)`, "Quality gates" line). */
export function planMilestoneGates(planText) {
  const start = planText.indexOf('## Milestones (S27)');
  const end = planText.indexOf('## Tasks (S28)');
  const s27 = start < 0 ? '' : planText.slice(start, end < 0 ? undefined : end);
  const gates = new Map();
  for (const block of s27.split(/\n(?=### PM-\d+ )/).slice(1)) {
    const id = /^### (PM-\d+) /.exec(block)[1];
    const from = block.search(/^Quality gates/m);
    const rest = from < 0 ? '' : block.slice(from);
    const stop = rest.search(/^(Risk:|Stop conditions)/m);
    const section = stop < 0 ? rest : rest.slice(0, stop);
    gates.set(id, [...new Set(section.match(/\bQG-\d+\b/g) ?? [])]);
  }
  return gates;
}

/** Errors of a milestone evidence document; `milestones` maps each known PM id to its listed gates. */
export function validateMilestoneEvidence(doc, { milestones }) {
  const errors = [];
  if (!same(keys(doc), TOP_KEYS) || doc.schemaVersion !== 1) return ['milestone evidence: invalid schema'];
  if (!Number.isInteger(doc.revision) || doc.revision < 1) errors.push('milestone evidence: invalid revision');
  if (!Array.isArray(doc.milestones)) return [...errors, 'milestone evidence: invalid entries'];
  const seen = new Set();
  for (const [index, entry] of doc.milestones.entries()) {
    const at = `milestone evidence ${index + 1}`;
    if (!same(keys(entry), ENTRY_KEYS)) {
      errors.push(`${at}: invalid entry`);
      continue;
    }
    const { milestone, exit, gates, recordedBy, approval } = entry;
    if (!milestones.has(milestone)) errors.push(`${at}: unknown milestone ${milestone}`);
    else if (seen.has(milestone)) errors.push(`${at}: duplicate milestone ${milestone}`);
    seen.add(milestone);
    if (!text(exit) || !hasReference(exit)) errors.push(`${at}: exit evidence without a verifiable reference`);
    const listed = milestones.get(milestone) ?? [];
    if (!keys(gates) || !same(keys(gates), [...listed].sort()))
      errors.push(`${at}: gates must be exactly ${listed.join(', ') || 'none'}`);
    else
      for (const gate of listed)
        if (!text(gates[gate]) || !hasReference(gates[gate]))
          errors.push(`${at}: ${gate} evidence without a verifiable reference`);
    if (!text(recordedBy)) errors.push(`${at}: missing recordedBy`);
    const approved =
      (same(keys(approval), ['state']) && approval.state === 'pending') ||
      (same(keys(approval), ['date', 'state']) &&
        approval.state === 'owner-approved' &&
        /^\d{4}-\d{2}-\d{2}$/.test(approval.date));
    if (!approved) errors.push(`${at}: invalid approval`);
  }
  return errors;
}

/** The `exitEvidence` input of `projectProgress`: owner-approved entries only, as one line per milestone. */
export function exitEvidenceFrom(doc) {
  return Object.fromEntries(
    doc.milestones
      .filter((entry) => entry.approval.state === 'owner-approved')
      .map((entry) => [
        entry.milestone,
        [`Exit: ${entry.exit}`, ...Object.entries(entry.gates).map(([gate, ref]) => `${gate}: ${ref}`)].join('; '),
      ]),
  );
}
