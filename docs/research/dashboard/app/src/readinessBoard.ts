// WS-17 readiness board: four computed lanes (owner decision 2026-12-14) derived only from the WS-12 readiness result
// (`workspaceReadiness`) and the typed dependency register. Lane rule (owner decision 2026-12-14): Needs decision when
// every verified blocker is an unresolved decision, also when unknown reasons remain (they stay on the card); Blocked
// when any verified blocker is something else. Nothing here reads text, infers a blocker from a matching
// identifier, writes or makes a request; a lane is never stored or moved by hand, and execution status is not part of
// it (D-WS-23, D-WS-33).
import type { ListRow } from './workspaceList.ts';

export const lanes = ['ready', 'blocked', 'needsDecision', 'unknown'] as const;
export type Lane = (typeof lanes)[number];

export type BoardReason = ListRow['readiness']['reasons'][number] & {
  /** True when the reason is an unresolved decision: the decisions check or a prerequisite on a decision record. */
  decision: boolean;
  /** For a prerequisite: every register source that records the edge (one reason however many sources record it). */
  registerPaths?: string[];
};
export type BoardCard = { row: ListRow; lane: Lane; reasons: BoardReason[] };

const decisionKinds = new Set(['decision', 'early-decision']);

/**
 * Every readiness reason of a row, in the WS-12 order, marked when it is a decision. A prerequisite is a decision only
 * through its typed register edge to a decision record (the edge's target key), never through a text match. The same
 * typed edge recorded in more than one register source is one reason that lists every source, as in the graph.
 */
export function boardReasons(row: ListRow, kindOf: (key: string) => string | undefined): BoardReason[] {
  const out: BoardReason[] = [];
  for (const reason of row.readiness.reasons) {
    if (reason.label === 'decisionsResolved') {
      out.push({ ...reason, decision: true });
      continue;
    }
    if (reason.id === undefined) {
      out.push({ ...reason, decision: false });
      continue;
    }
    if (out.some((entry) => entry.label === reason.label && entry.id === reason.id)) continue;
    const edges = row.item.relationships.filter((entry) => entry.kind === reason.label && entry.sourceId === reason.id);
    const targetKey = edges.find((entry) => entry.targetKey)?.targetKey;
    const kind = targetKey ? kindOf(targetKey) : undefined;
    out.push({
      ...reason,
      decision: kind !== undefined && decisionKinds.has(kind),
      registerPaths: [...new Set(edges.map((entry) => entry.sourcePath))],
    });
  }
  return out;
}

/**
 * The lane of one row. Ready and Unknown are the WS-12 states unchanged, so unknown is never counted as ready. A
 * WS-12 "blocked" row (at least one verified blocker) is Needs decision when every verified blocker is an unresolved
 * decision, and Blocked otherwise.
 */
export function boardLane(reasons: readonly BoardReason[], state: ListRow['readiness']['state']): Lane {
  if (state !== 'blocked') return state;
  return reasons.filter((reason) => reason.verified).every((reason) => reason.decision) ? 'needsDecision' : 'blocked';
}

/** The board: every row in exactly one lane, in the order given, with all of its reasons. */
export function readinessBoard(
  rows: readonly ListRow[],
  kindOf: (key: string) => string | undefined,
): Record<Lane, BoardCard[]> {
  const board: Record<Lane, BoardCard[]> = { ready: [], blocked: [], needsDecision: [], unknown: [] };
  for (const row of rows) {
    const reasons = boardReasons(row, kindOf);
    const lane = boardLane(reasons, row.readiness.state);
    board[lane].push({ row, lane, reasons });
  }
  return board;
}
