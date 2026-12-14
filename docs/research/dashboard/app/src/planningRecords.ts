// Pure projections of server-confirmed planning (WS-10, WS-11, WS-13). They read only what the planning gateway
// returned for the owner and the public source snapshot; they never write, make requests or change authorization.
import {
  PlanningError,
  type Outcome,
  type PlanningItem,
  type PlanningSnapshot,
  type Priority,
} from './planningGateway.ts';
import type { SourceSnapshot } from './sourceSnapshot.ts';
import type { WorkspaceEvidence } from './workspaceList.ts';

export type InboxRow = {
  order: string;
  key: string;
  /** The server-confirmed record, or null when the server holds none (no default outcome). */
  confirmed: PlanningItem | null;
};

/** Source queue order: numeric queue position, whatever order the rows are stored in. The Decisions page uses it. */
export function queueOrder<Row extends { order: string }>(rows: readonly Row[]): Row[] {
  return [...rows].sort((a, b) => Number(a.order) - Number(b.order));
}

/** The decision inbox: every queued decision in source queue order with its server-confirmed state. */
export function decisionInbox(source: SourceSnapshot, snapshot?: PlanningSnapshot): InboxRow[] {
  const pinned = snapshot?.revision === source.revision ? snapshot : undefined;
  return queueOrder(source.queue).map(({ order, key }) => ({ order, key, confirmed: pinned?.items.get(key) ?? null }));
}

/**
 * Evidence the Workspace list may use from confirmed planning: business priority and update time only. A confirmed
 * outcome (even approve) is planning, never authorization, so no readiness evidence is derived from it.
 */
export function planningEvidence(snapshot: PlanningSnapshot): WorkspaceEvidence {
  return {
    revision: snapshot.revision,
    asOf: snapshot.asOf,
    priorityComplete: { unknown: snapshot.reconciliationKeys },
    items: new Map(
      [...snapshot.items].map(([key, item]) => [
        key,
        { ...(item.priority ? { priority: item.priority } : {}), updatedAt: item.updatedAt },
      ]),
    ),
  };
}

export const exportFormat = 'ritm-workspace-planning-export';
export const exportFormatVersion = 1;

export type ExportRecord = {
  key: string;
  sourceId: string;
  kind: string;
  sourceFingerprint: string;
  queueOrder: string | null;
  revision: number;
  confirmedAt: string;
  priority: Priority | null;
  outcome: Outcome | null;
  rationale: string | null;
  governance: 'owner-confirmed';
};

export type PlanningExport = {
  format: typeof exportFormat;
  formatVersion: typeof exportFormatVersion;
  sourceSha: string;
  planningRevision: number;
  confirmedAsOf: string;
  governance: { state: 'owner-confirmed'; repositoryRecorded: false; grantsAuthorization: false };
  records: ExportRecord[];
};

/**
 * Keys the owner can select for export (WS-C-13 "selected keys"): confirmed records of the pinned source revision that
 * do not wait on reconciliation, in source order. A stale snapshot offers none.
 */
export function exportCandidates(source: SourceSnapshot, snapshot: PlanningSnapshot): string[] {
  if (snapshot.revision !== source.revision) return [];
  return source.items
    .map(({ key }) => key)
    .filter((key) => snapshot.items.has(key) && !snapshot.reconciliationKeys.has(key));
}

/** The visible message for an export failure: each refusal keeps its own meaning. */
export function exportFailure(error: unknown): 'exportStale' | 'exportInvalid' | 'exportFailed' {
  if (error instanceof PlanningError && error.issue === 'stale_source') return 'exportStale';
  if (error instanceof PlanningError && error.issue === 'invalid_request') return 'exportInvalid';
  return 'exportFailed';
}

/**
 * WS-C-13: a revision-pinned export of confirmed records only, keyed by stable source keys. Private notes stay out.
 * Unsaved drafts never reach the snapshot, and records that wait on reconciliation are not in it, so neither is
 * exported. `selected` holds the owner's selected keys (all candidates by default in the UI); an empty selection or an
 * unknown key is refused. The result is a file for the owner to carry; nothing is written to GitHub or elsewhere.
 */
export function buildPlanningExport(
  source: SourceSnapshot,
  snapshot: PlanningSnapshot,
  selected?: readonly string[],
): PlanningExport {
  if (snapshot.revision !== source.revision || !/^[a-f0-9]{40}$/.test(source.revision)) {
    throw new PlanningError('stale_source');
  }
  const known = new Set(source.items.map(({ key }) => key));
  if (selected && (selected.length === 0 || selected.some((key) => !known.has(key)))) {
    throw new PlanningError('invalid_request');
  }
  const wanted = selected ? new Set(selected) : undefined;
  const queue = new Map(source.queue.map(({ key, order }) => [key, order]));
  const records = source.items.flatMap((item): ExportRecord[] => {
    const row = snapshot.items.get(item.key);
    if (!row || (wanted && !wanted.has(item.key)) || snapshot.reconciliationKeys.has(item.key)) return [];
    return [
      {
        key: item.key,
        sourceId: item.sourceId,
        kind: item.kind,
        sourceFingerprint: item.provenance.fingerprint,
        queueOrder: queue.get(item.key) ?? null,
        revision: row.revision,
        confirmedAt: new Date(row.updatedAt).toISOString(),
        priority: row.priority,
        outcome: row.outcome,
        rationale: row.rationale,
        governance: 'owner-confirmed',
      },
    ];
  });
  return {
    format: exportFormat,
    formatVersion: exportFormatVersion,
    sourceSha: source.revision,
    planningRevision: snapshot.planningRevision,
    confirmedAsOf: new Date(snapshot.asOf).toISOString(),
    governance: { state: 'owner-confirmed', repositoryRecorded: false, grantsAuthorization: false },
    records,
  };
}

export function exportFileName(value: PlanningExport): string {
  return `ritm-planning-${value.sourceSha.slice(0, 12)}-r${value.planningRevision}.json`;
}

export function serializePlanningExport(value: PlanningExport): string {
  return `${JSON.stringify(value, null, 2)}\n`;
}
