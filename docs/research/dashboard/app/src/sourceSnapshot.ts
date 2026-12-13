// Public, read-only view of the normalized source snapshot. It carries no owner state or authorization.
type SourceItem = {
  key: string;
  sourceId: string;
  kind: string;
  title: string | null;
  raw: Record<string, unknown>;
  provenance: { sourceId: string; paths: string[]; revision: string; fingerprint: string };
  verificationFlags: number;
  relationships: { kind: string; sourceId: string; targetKey: string | null; sourcePath: string }[];
};

export type SourceSnapshot = {
  schemaVersion: 1;
  revision: string;
  items: SourceItem[];
  queue: { order: string; key: string; fingerprint: string; sourcePath: string }[];
};

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function text(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0;
}

function fingerprint(value: unknown): boolean {
  return typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
}

function validItem(value: unknown, revision: string): value is SourceItem {
  if (!record(value) || !record(value.provenance)) return false;
  const p = value.provenance;
  return (
    text(value.key) &&
    text(value.sourceId) &&
    text(value.kind) &&
    value.key === `${value.kind}:${value.sourceId}` &&
    (value.title === null || typeof value.title === 'string') &&
    record(value.raw) &&
    value.raw.id === value.sourceId &&
    p.sourceId === value.sourceId &&
    p.revision === revision &&
    fingerprint(p.fingerprint) &&
    Array.isArray(p.paths) &&
    p.paths.length > 0 &&
    p.paths.every(text) &&
    typeof value.verificationFlags === 'number' &&
    Number.isSafeInteger(value.verificationFlags) &&
    value.verificationFlags >= 0 &&
    Array.isArray(value.relationships) &&
    value.relationships.every(
      (edge: unknown) =>
        record(edge) &&
        text(edge.kind) &&
        text(edge.sourceId) &&
        (edge.targetKey === null || text(edge.targetKey)) &&
        text(edge.sourcePath),
    )
  );
}

export function decodeSourceSnapshot(value: unknown, head: string): SourceSnapshot {
  if (
    !record(value) ||
    value.schemaVersion !== 1 ||
    typeof value.revision !== 'string' ||
    !/^[a-f0-9]{40}$/.test(value.revision) ||
    !/^[a-f0-9]{7,40}$/.test(head) ||
    !value.revision.startsWith(head) ||
    !Array.isArray(value.items) ||
    !Array.isArray(value.queue)
  ) {
    throw new Error('Invalid or mismatched workspace snapshot');
  }
  const revision = value.revision;
  const keys = new Map<string, string>();
  const ids = new Set<string>();
  const decisionKeys = new Set<string>();
  for (const item of value.items as unknown[]) {
    if (!validItem(item, revision) || keys.has(item.key) || ids.has(item.sourceId)) {
      throw new Error('Invalid or duplicate workspace item');
    }
    keys.set(item.key, item.sourceId);
    ids.add(item.sourceId);
    if (item.kind === 'decision') decisionKeys.add(item.key);
  }
  for (const item of value.items as SourceItem[]) {
    for (const edge of item.relationships) {
      if (edge.targetKey === null ? ids.has(edge.sourceId) : keys.get(edge.targetKey) !== edge.sourceId) {
        throw new Error('Invalid workspace relationship');
      }
    }
  }
  const queueKeys = new Set<string>();
  const orders = new Set<string>();
  for (const row of value.queue as unknown[]) {
    if (
      !record(row) ||
      !text(row.order) ||
      !/^\d+$/.test(row.order) ||
      !text(row.key) ||
      !decisionKeys.has(row.key) ||
      !fingerprint(row.fingerprint) ||
      !text(row.sourcePath) ||
      queueKeys.has(row.key) ||
      orders.has(row.order)
    ) {
      throw new Error('Invalid workspace queue');
    }
    queueKeys.add(row.key);
    orders.add(row.order);
  }
  return value as SourceSnapshot;
}
