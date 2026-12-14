// WS-17 dependency explorer: the neighbourhood of one record in the dependency register (RV-WS-03: the register's typed
// edges are authoritative). Only the register's hard, soft and conditional edges are used; a record is never linked by
// a text match, and other relationships (part-of, milestone, affects) are not dependencies. Pure: no request, no write.
import type { SourceSnapshot } from './sourceSnapshot.ts';

type Item = SourceSnapshot['items'][number];

export const edgeKinds = ['hard', 'soft', 'conditional'] as const;
export type EdgeKind = (typeof edgeKinds)[number];
const isEdgeKind = (kind: string): kind is EdgeKind => (edgeKinds as readonly string[]).includes(kind);

/**
 * How each edge type is drawn. Types differ by line pattern and weight as well as colour, so no type is told apart by
 * colour alone (the text alternative names every type).
 */
export const edgeStyle: Record<EdgeKind, { dash: string; width: number; colour: string }> = {
  hard: { dash: '', width: 3, colour: 'var(--accent)' },
  soft: { dash: '8 5', width: 1.5, colour: 'var(--muted)' },
  conditional: { dash: '2 4', width: 2.5, colour: 'var(--warn)' },
};

/**
 * One end of an edge next to the centre. `key` is null when the register names a record the snapshot lacks. The same
 * typed edge can be recorded in more than one register source; it is drawn once and keeps every source path.
 */
export type GraphNeighbour = { kind: EdgeKind; key: string | null; sourceId: string; sourcePaths: string[] };
export type GraphIndex = {
  items: ReadonlyMap<string, Item>;
  /** Edges that point at a record, keyed by that record: who depends on it. */
  incoming: ReadonlyMap<string, readonly GraphNeighbour[]>;
};
export type Neighbourhood = {
  centre: Item;
  /** Records the centre depends on (its own register edges), in source order. */
  prerequisites: GraphNeighbour[];
  /** Records that depend on the centre. Resolving the centre may unblock them; it does not make them ready. */
  dependents: GraphNeighbour[];
};

/** Adds a register entry to a neighbour list, merging an entry with the same type and record. */
function add(list: GraphNeighbour[], kind: EdgeKind, key: string | null, sourceId: string, sourcePath: string) {
  const same = list.find((entry) => entry.kind === kind && entry.key === key && entry.sourceId === sourceId);
  if (!same) list.push({ kind, key, sourceId, sourcePaths: [sourcePath] });
  else if (!same.sourcePaths.includes(sourcePath)) same.sourcePaths.push(sourcePath);
}

export function graphIndex(items: readonly Item[]): GraphIndex {
  const incoming = new Map<string, GraphNeighbour[]>();
  for (const item of items) {
    for (const edge of item.relationships) {
      if (!isEdgeKind(edge.kind) || !edge.targetKey) continue;
      let list = incoming.get(edge.targetKey);
      if (!list) incoming.set(edge.targetKey, (list = []));
      add(list, edge.kind, item.key, item.sourceId, edge.sourcePath);
    }
  }
  return { items: new Map(items.map((item) => [item.key, item])), incoming };
}

export function neighbourhood(index: GraphIndex, key: string): Neighbourhood | undefined {
  const centre = index.items.get(key);
  if (!centre) return undefined;
  const prerequisites: GraphNeighbour[] = [];
  for (const edge of centre.relationships) {
    if (isEdgeKind(edge.kind)) add(prerequisites, edge.kind, edge.targetKey, edge.sourceId, edge.sourcePath);
  }
  return { centre, prerequisites, dependents: (index.incoming.get(key) ?? []).map((entry) => ({ ...entry })) };
}

/** True when the record has at least one register edge in either direction. */
export function hasEdges(index: GraphIndex, key: string): boolean {
  const item = index.items.get(key);
  return Boolean((item && item.relationships.some((edge) => isEdgeKind(edge.kind))) || index.incoming.get(key)?.length);
}
