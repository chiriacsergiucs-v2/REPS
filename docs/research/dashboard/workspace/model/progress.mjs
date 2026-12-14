// WS-19: the verified-progress projection, built at data-build time from repository ledgers only (D-WS-17). It keeps
// mapping, sufficient evidence and verified completion apart (FLOW 03 metrics): an unmapped task is unknown, a mapped
// task is not complete until its package's ledger row is Done with a verifiable reference, a Done row without one is
// shown as unverified and never upgraded, and a ratio with a zero denominator is N/A (null). Read-only: nothing here
// writes a ledger or a status.

export const STATUSES = ['Not started', 'In progress', 'Partially done', 'Blocked', 'Done'];
export const LANES = ['Not started', 'In progress', 'Partially done', 'Blocked', 'Done', 'Done unverified', 'Unknown'];

const cells = (line) =>
  line
    .trim()
    .replace(/^\|+|\|+$/g, '')
    .split(/(?<!\\)\|/)
    .map((cell) => cell.trim().replace(/\\\|/g, '|'));

/** Ledger rows `| ID | Item | Status | Evidence |` whose id matches `pattern` (anchored). */
export function parseLedger(markdown, pattern) {
  const out = [];
  for (const line of markdown.split('\n')) {
    if (!line.startsWith('| ')) continue;
    const row = cells(line);
    if (row.length !== 4 || !pattern.test(row[0])) continue;
    out.push({ id: row[0], title: row[1], status: row[2], evidence: row[3] });
  }
  return out;
}

/**
 * A verifiable reference as the ledgers define Done evidence: a pull request number, a commit sha (7–40 hex with at
 * least one digit and one letter) or a CI run id.
 */
export function hasReference(evidence) {
  return (
    /\bPR #[1-9]\d*\b/.test(evidence) ||
    /\b(?=[0-9a-f]*\d)(?=[0-9a-f]*[a-f])[0-9a-f]{7,40}\b/.test(evidence) ||
    /\brun \d{6,}\b/.test(evidence)
  );
}

export const ratio = (numerator, denominator) => ({
  numerator,
  denominator,
  value: denominator === 0 ? null : numerator / denominator,
});

/** One ledger record with its lane. `ids` adds known items that have no ledger row (status Unknown). */
export function ledgerRecords(rows, ids = []) {
  const byId = new Map(rows.map((row) => [row.id, row]));
  for (const id of ids) if (!byId.has(id)) byId.set(id, { id, title: '', status: '', evidence: '' });
  return [...byId.values()].map(({ id, title, status, evidence }) => {
    const known = STATUSES.includes(status);
    const verified = status === 'Done' ? hasReference(evidence) : null;
    const lane = !known ? 'Unknown' : status === 'Done' && !verified ? 'Done unverified' : status;
    return { id, title, status: known ? status : 'Unknown', evidence, verified, lane };
  });
}

export function laneCounts(records) {
  const counts = Object.fromEntries(LANES.map((lane) => [lane, 0]));
  for (const { lane } of records) counts[lane] += 1;
  return counts;
}

/**
 * The whole projection. `tasks` are the plan's PT records ({ id, title, milestone }); `milestones` the PM records
 * ({ id, name, gates }); `mapping` a validated mapping document; `exitEvidence` the repository evidence that a
 * milestone's exit criteria and gates are met, by PM id (none is recorded in the repository today).
 */
export function projectProgress({ tasks, milestones, mapping, app, workspace, delivery, exitEvidence = {} }) {
  const packages = ledgerRecords(app.rows, app.ids);
  const packageById = new Map(packages.map((record) => [record.id, record]));
  const mapped = new Map(mapping.mappings.map((entry) => [entry.task, entry]));
  const projected = tasks.map(({ id, title, milestone }) => {
    const entry = mapped.get(id);
    if (!entry) return { id, title, milestone, mapping: 'unmapped', evidence: 'none', completion: 'unknown' };
    const record = packageById.get(entry.package);
    const sufficient = Boolean(record && record.status !== 'Unknown' && hasReference(record.evidence));
    // A completion claim rests on the mapping as much as on the evidence: until the owner approves the mapping
    // (G-127) the task's completion stays unknown, whatever its package's status (WS-AC-19-02, D-WS-17).
    const approved = entry.approval.state === 'owner-approved';
    return {
      id,
      title,
      milestone,
      mapping: 'mapped',
      package: entry.package,
      approval: entry.approval.state,
      source: entry.source,
      evidence: sufficient ? 'sufficient' : 'insufficient',
      completion: !sufficient || !approved ? 'unknown' : record.status === 'Done' ? 'verified' : 'not-complete',
      packageStatus: record?.lane ?? 'Unknown',
    };
  });
  const count = (predicate) => projected.filter(predicate).length;
  const mappedCount = count((task) => task.mapping === 'mapped');
  const milestoneRows = milestones.map(({ id, name, gates }) => {
    const own = projected.filter((task) => task.milestone === id);
    const verified = own.filter((task) => task.completion === 'verified').length;
    const evidence = exitEvidence[id] ?? null;
    const state =
      own.length === 0
        ? 'unknown'
        : own.some((task) => task.completion === 'not-complete')
          ? 'incomplete'
          : verified === own.length && evidence
            ? 'complete'
            : 'unknown';
    return { id, name, gates, exitEvidence: evidence, tasks: own.length, verified: ratio(verified, own.length), state };
  });
  const ws = ledgerRecords(workspace.rows);
  const dp = ledgerRecords(delivery.rows);
  return {
    mappingRevision: mapping.revision,
    metrics: {
      tasks: projected.length,
      mappingCoverage: ratio(mappedCount, projected.length),
      approvedMappings: ratio(
        count((task) => task.approval === 'owner-approved'),
        projected.length,
      ),
      sufficientEvidence: ratio(
        count((task) => task.evidence === 'sufficient'),
        mappedCount,
      ),
      verifiedCompletion: ratio(
        count((task) => task.completion === 'verified'),
        projected.length,
      ),
      unmapped: count((task) => task.mapping === 'unmapped'),
      mappedUnknown: count((task) => task.mapping === 'mapped' && task.completion === 'unknown'),
      notComplete: count((task) => task.completion === 'not-complete'),
    },
    mappedTasks: projected.filter((task) => task.mapping === 'mapped'),
    milestones: milestoneRows,
    ledgers: {
      app: { records: packages, counts: laneCounts(packages) },
      workspace: { records: ws, counts: laneCounts(ws) },
      delivery: { records: dp, counts: laneCounts(dp) },
    },
  };
}
