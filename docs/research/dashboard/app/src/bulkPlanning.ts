// WS-16 bulk planning operations: pure selection, eligibility and result logic. A bulk change is N individual
// receipt-backed priority commands through the existing planning mutation (no new contract); it never touches outcome,
// rationale, notes, milestone, source fields or execution status (D-WS-30), and it never approves, deletes or marks
// anything done. Nothing here makes a request.
import {
  priorities,
  type PlanningIssue,
  type PlanningPatch,
  type PlanningSnapshot,
  type Priority,
} from './planningGateway.ts';
import { exportCandidates } from './planningRecords.ts';
import type { SourceSnapshot } from './sourceSnapshot.ts';
import type { ListRow } from './workspaceList.ts';

/** FLOW 03 business priority: four values or unassigned ("clear"), and no default. */
export const bulkPriorities = [...priorities, 'unassigned'] as const;
export type BulkPriority = (typeof bulkPriorities)[number];

/** The only patch a bulk change sends: business priority, with "clear" as unassigned (owner decision 2026-12-14). */
export function bulkPatch(value: BulkPriority): PlanningPatch {
  return { priority: value === 'unassigned' ? null : (value satisfies Priority) };
}

export type BulkSkipReason = 'unknown_key' | 'awaiting_reconciliation' | 'archived' | 'stale_source';
export type BulkSkip = { key: string; reason: BulkSkipReason };

/**
 * Splits a selection into the records this owner may change in bulk and the ones that are skipped with a reason:
 * a key the pinned source does not hold, a record that waits on reconciliation or was archived, or a snapshot of
 * another source revision. The server still decides every command (owner guard, revision and source checks).
 */
export function bulkEligibility(
  selected: Iterable<string>,
  sourceKeys: readonly string[],
  snapshot: PlanningSnapshot,
  sourceRevision: string,
  archived: ReadonlySet<string> = new Set(),
): { eligible: string[]; skipped: BulkSkip[] } {
  const known = new Set(sourceKeys);
  const eligible: string[] = [];
  const skipped: BulkSkip[] = [];
  for (const key of new Set(selected)) {
    const reason: BulkSkipReason | undefined =
      snapshot.revision !== sourceRevision
        ? 'stale_source'
        : !known.has(key)
          ? 'unknown_key'
          : archived.has(key)
            ? 'archived'
            : snapshot.reconciliationKeys.has(key)
              ? 'awaiting_reconciliation'
              : undefined;
    if (reason) skipped.push({ key, reason });
    else eligible.push(key);
  }
  return { eligible, skipped };
}

/**
 * The record keys the Workspace list shows, given its groups and the expanded task groups. Inside one rendered group a
 * task whose proposal is in the same group sits in that proposal's collapsible task list, so it is visible only while
 * that list is expanded; every other row is visible.
 */
export function visibleKeys(groups: Iterable<readonly ListRow[]>, expanded: ReadonlySet<string>): Set<string> {
  const visible = new Set<string>();
  for (const rows of groups) {
    const keys = new Set(rows.map(({ item }) => item.key));
    for (const row of rows) {
      const nested = row.parent !== null && keys.has(row.parent);
      if (!nested || expanded.has(row.parent as string)) visible.add(row.item.key);
    }
  }
  return visible;
}

export type HiddenSelection = { filtered: string[]; collapsed: string[]; collapsedParents: string[] };

/**
 * WS-AC-16-02: the selected records the owner cannot see right now, split into those the current filters exclude and
 * those inside a collapsed task group (with the groups to expand).
 */
export function hiddenSelection(
  selected: Iterable<string>,
  matching: readonly ListRow[],
  visible: ReadonlySet<string>,
): HiddenSelection {
  const rows = new Map(matching.map((row) => [row.item.key, row]));
  const filtered: string[] = [];
  const collapsed: string[] = [];
  const parents = new Set<string>();
  for (const key of new Set(selected)) {
    if (visible.has(key)) continue;
    const row = rows.get(key);
    if (!row) filtered.push(key);
    else {
      collapsed.push(key);
      if (row.parent) parents.add(row.parent);
    }
  }
  return { filtered, collapsed, collapsedParents: [...parents] };
}

export type BulkStatus = 'confirmed' | 'conflict' | 'failed' | 'unconfirmed';
export type BulkResult = {
  key: string;
  status: BulkStatus;
  /** Why a command failed or stayed unconfirmed. */
  issue?: PlanningIssue;
  /** For a conflict: the latest server-confirmed priority (null is unassigned), once planning was read again. */
  latest?: Priority | null;
};

/** A command's outcome from its typed error: a stale base is a conflict, an uncertain answer stays unconfirmed. */
export function bulkStatus(issue: PlanningIssue): BulkStatus {
  if (issue === 'stale_revision') return 'conflict';
  if (issue === 'unconfirmed' || issue === 'offline') return 'unconfirmed';
  return 'failed';
}

export function bulkSummary(results: readonly BulkResult[]): Record<BulkStatus, number> {
  const summary: Record<BulkStatus, number> = { confirmed: 0, conflict: 0, failed: 0, unconfirmed: 0 };
  for (const { status } of results) summary[status] += 1;
  return summary;
}

/**
 * WS-AC-16-04: the selected keys the WS-13 export accepts, i.e. selected records that are server-confirmed for the
 * pinned source revision and do not wait on reconciliation, in source order.
 */
export function bulkExportKeys(
  selected: ReadonlySet<string>,
  source: SourceSnapshot,
  snapshot: PlanningSnapshot,
): string[] {
  return exportCandidates(source, snapshot).filter((key) => selected.has(key));
}
