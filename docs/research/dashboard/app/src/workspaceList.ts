import type { SourceSnapshot } from './sourceSnapshot.ts';

type Item = SourceSnapshot['items'][number];
export const unknown = 'unknown';
const domains = new Set([
  'food',
  'strength',
  'transfer',
  'coaching',
  'discovery',
  'commerce',
  'consent',
  'identity',
  'measurement',
]);
export const dimensions = [
  'kind',
  'domain',
  'capability',
  'milestone',
  'scope',
  'priority',
  'readiness',
  'outcome',
  'governance',
  'verify',
  'effort',
  'layer',
  'adr',
  'register',
  'dependencies',
  'affected',
  'evidence',
  'approval',
  'impact',
  'activity',
] as const;
export type Dimension = (typeof dimensions)[number];
export const sortFields = ['id', 'title', 'effort', 'milestone', 'queue', 'dependency', 'impact', 'updated'] as const;
type SortField = (typeof sortFields)[number];
export type ListRow = {
  item: Item;
  parent: string | null;
  search: string;
  facets: Record<Dimension, string[]>;
  readiness: ReturnType<typeof workspaceReadiness>;
  sort: Record<SortField, string | number | null>;
};
const text = (value: unknown) =>
  typeof value === 'string' && value.trim()
    ? [value.trim()]
    : typeof value === 'number' && Number.isFinite(value)
      ? [String(value)]
      : [];
// Search indexes source values only, never JSON keys or punctuation (FLOW 04 search).
const leaves = (value: unknown): string[] =>
  typeof value === 'string' || typeof value === 'number'
    ? [String(value)]
    : Array.isArray(value)
      ? value.flatMap(leaves)
      : value && typeof value === 'object'
        ? Object.values(value).flatMap(leaves)
        : [];
const fold = (value: string) =>
  value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();
const contributes = (item: Item) => item.relationships.find((edge) => edge.kind === 'part-of')?.targetKey ?? null;

const readinessChecks = ['authorization', 'decisionsResolved', 'completionMapped', 'stopConditionsCleared'] as const;
type ReadinessCheck = (typeof readinessChecks)[number];
export type ReadinessEvidence = Partial<Record<ReadinessCheck, boolean>> & {
  prerequisites?: Readonly<Record<string, boolean>>;
  /** Repository paths that state a check's value (repository evidence only; a caller's value has none). */
  sources?: Partial<Record<ReadinessCheck, readonly string[]>>;
  /** Repository paths that state a prerequisite's value, keyed like `prerequisites`. */
  prerequisiteSources?: Readonly<Record<string, readonly string[]>>;
};
export type ReadinessReason = { label: string; id?: string; verified: boolean; sources?: readonly string[] };
export type ReadinessPass = { label: string; id?: string; sources: readonly string[] };

export function workspaceReadiness(
  item: Item,
  evidence?: ReadinessEvidence,
): { state: 'unknown' | 'blocked' | 'ready'; reasons: ReadinessReason[]; passed?: ReadinessPass[] } {
  const passed: ReadinessPass[] = [];
  const note = (label: string, sources: readonly string[] | undefined, id?: string) => {
    if (sources?.length && !passed.some((entry) => entry.label === label && entry.id === id))
      passed.push({ label, ...(id ? { id } : {}), sources });
  };
  const reasons = readinessChecks.flatMap((check): ReadinessReason[] => {
    const value = evidence?.[check];
    const sources = evidence?.sources?.[check];
    if (value === true) {
      note(check, sources);
      return [];
    }
    return [{ label: check, verified: value === false, ...(value === false && sources ? { sources } : {}) }];
  });
  const prerequisites = item.relationships.flatMap((edge): ReadinessReason[] => {
    if (edge.kind !== 'hard' && edge.kind !== 'conditional') return [];
    const key = edge.targetKey;
    // Conditional dependencies stay unknown until a trusted source resolves the condition.
    const value = key ? evidence?.prerequisites?.[key] : undefined;
    const sources = key ? evidence?.prerequisiteSources?.[key] : undefined;
    if (value === true) {
      note(edge.kind, sources, edge.sourceId);
      return [];
    }
    return [
      {
        label: edge.kind,
        id: edge.sourceId,
        verified: value === false,
        ...(value === false && sources ? { sources } : {}),
      },
    ];
  });
  const all = [...reasons, ...prerequisites];
  return {
    state: all.some((reason) => reason.verified) ? 'blocked' : all.length ? 'unknown' : 'ready',
    reasons: all,
    ...(passed.length ? { passed } : {}),
  };
}

/** One repository-stated value with the repository paths that state it. */
export type EvidenceValue = { value: boolean; sources: readonly string[] };
/**
 * Public readiness evidence that build-data.mjs derives from repository files at the snapshot revision (G-138). A
 * record or check it does not list is unknown.
 */
export type RepositoryReadiness = {
  revision: string;
  records: Readonly<Record<string, Partial<Record<ReadinessCheck, EvidenceValue>>>>;
  prerequisites: Readonly<Record<string, EvidenceValue>>;
};

/**
 * The readiness evidence of one record: what the repository states, then a caller's value for a check the repository
 * leaves unknown. The repository is the record of progress (D-WS-17), so a caller never overrides it.
 */
function mergeReadiness(
  key: string,
  repository: RepositoryReadiness | undefined,
  prerequisiteValues: Readonly<Record<string, boolean>> | undefined,
  prerequisiteSources: Readonly<Record<string, readonly string[]>> | undefined,
  caller: ReadinessEvidence | undefined,
): ReadinessEvidence | undefined {
  const own = repository?.records[key];
  if (!own && !prerequisiteValues) return caller;
  const merged: ReadinessEvidence = { ...caller };
  const sources: Partial<Record<ReadinessCheck, readonly string[]>> = {};
  for (const check of readinessChecks) {
    const stated = own?.[check];
    if (stated) {
      merged[check] = stated.value;
      sources[check] = stated.sources;
    }
  }
  if (Object.keys(sources).length) merged.sources = sources;
  if (prerequisiteValues) merged.prerequisites = { ...caller?.prerequisites, ...prerequisiteValues };
  if (prerequisiteSources) merged.prerequisiteSources = prerequisiteSources;
  return merged;
}

type ItemEvidence = {
  needsApproval?: boolean;
  priority?: 'critical' | 'high' | 'medium' | 'low';
  updatedAt?: number;
  readiness?: ReadinessEvidence;
};

// Callers may supply authorized evidence for the exact snapshot revision. The public route
// does not read or persist private evidence. The time anchor lets cached and test views agree.
export type WorkspaceEvidence = {
  revision: string;
  asOf: number;
  items: ReadonlyMap<string, ItemEvidence>;
  // Set when the source holds every saved priority: an absent one is unassigned (no default
  // assigned), except the listed keys, whose priority waits on reconciliation and stays unknown.
  priorityComplete?: { unknown: ReadonlySet<string> };
};

const week = 7 * 24 * 60 * 60 * 1000;
const highImpact = 2;

function decisionImpact(item: Item): number | null {
  if (item.kind !== 'decision' && item.kind !== 'early-decision') return null;
  const targets = new Set(
    item.relationships.flatMap((edge) => (edge.kind === 'affects' && edge.targetKey ? [edge.targetKey] : [])),
  );
  return targets.size || null;
}

export function indexWorkspace(
  snapshot: SourceSnapshot,
  evidence?: WorkspaceEvidence,
  repository?: RepositoryReadiness,
): ListRow[] {
  const currentEvidence = evidence?.revision === snapshot.revision ? evidence : undefined;
  // Repository readiness counts only for the exact snapshot revision it was built from.
  const currentRepository = repository?.revision === snapshot.revision ? repository : undefined;
  const repositoryPrerequisites =
    currentRepository && Object.keys(currentRepository.prerequisites).length
      ? {
          values: Object.fromEntries(
            Object.entries(currentRepository.prerequisites).map(([key, { value }]) => [key, value]),
          ),
          sources: Object.fromEntries(
            Object.entries(currentRepository.prerequisites).map(([key, { sources }]) => [key, sources]),
          ),
        }
      : undefined;
  const items = new Map(snapshot.items.map((item) => [item.key, item]));
  const queue = new Map(snapshot.queue.map((entry) => [entry.key, Number(entry.order)]));
  const order = new Map<string, number>();
  const visiting = new Set<string>();
  function rank(item: Item): number {
    const known = order.get(item.key);
    if (known !== undefined) return known;
    if (visiting.has(item.key)) return 0;
    visiting.add(item.key);
    let result = 0;
    for (const edge of item.relationships) {
      const target = edge.targetKey && items.get(edge.targetKey);
      if (edge.kind === 'hard' && target && target.kind === 'task') result = Math.max(result, rank(target) + 1);
    }
    visiting.delete(item.key);
    order.set(item.key, result);
    return result;
  }

  return snapshot.items.map((item) => {
    const parentKey = item.kind === 'task' ? contributes(item) : null;
    const parent = parentKey ? items.get(parentKey) : undefined;
    const proposal = item.kind === 'proposal' ? item : parent?.kind === 'proposal' ? parent : undefined;
    const [domain] = text(proposal?.raw.domain);
    const milestone = item.kind === 'milestone' ? [item.sourceId] : text(item.raw.milestone);
    const dependencies = item.relationships.filter((edge) => ['hard', 'soft', 'conditional'].includes(edge.kind));
    const known = currentEvidence?.items.get(item.key);
    const readiness = workspaceReadiness(
      item,
      mergeReadiness(
        item.key,
        currentRepository,
        repositoryPrerequisites?.values,
        repositoryPrerequisites?.sources,
        known?.readiness,
      ),
    );
    const impact = decisionImpact(item);
    const asOf = currentEvidence?.asOf;
    const updated = known?.updatedAt;
    const age = asOf !== undefined && updated !== undefined ? asOf - updated : NaN;
    const hasUpdate = Number.isFinite(age) && age >= 0;
    const facets: ListRow['facets'] = {
      kind: [item.kind],
      domain: domain && domains.has(domain) ? [domain] : [],
      capability: [], // No approved capability mapping is published.
      milestone,
      scope: text(proposal?.raw.scopeClass),
      priority: known?.priority
        ? [known.priority]
        : currentEvidence?.priorityComplete && !currentEvidence.priorityComplete.unknown.has(item.key)
          ? ['unassigned']
          : [],
      readiness: [readiness.state],
      outcome: [],
      governance: [],
      verify: [item.verificationFlags ? 'yes' : 'no'],
      effort: text(item.raw.effort),
      layer: text(proposal?.raw.layer),
      adr: dependencies.map((edge) => edge.sourceId).filter((id) => /^PA-\d+$/.test(id)),
      register: text(proposal?.raw.registerStatus),
      dependencies: [...new Set(dependencies.map((edge) => edge.kind))],
      affected: item.relationships.filter((edge) => edge.kind === 'affects').map((edge) => edge.sourceId),
      evidence: item.provenance.paths,
      approval: known?.needsApproval === undefined ? [] : [known.needsApproval ? 'required' : 'clear'],
      impact: impact === null ? [] : [impact >= highImpact ? 'multiple' : 'single'],
      activity: hasUpdate ? [age <= week ? 'recent' : 'older'] : [],
    };
    return {
      item,
      readiness,
      parent: parent?.kind === 'proposal' ? parent.key : null,
      search: fold([item.sourceId, item.title ?? '', ...leaves(item.raw)].join(' ')),
      facets,
      sort: {
        id: item.sourceId,
        title: item.title,
        effort: typeof item.raw.effort === 'number' && Number.isFinite(item.raw.effort) ? item.raw.effort : null,
        milestone: milestone[0] ?? null,
        queue: queue.get(item.key) ?? null,
        dependency: item.kind === 'task' ? rank(item) : null,
        impact,
        updated: hasUpdate ? (updated ?? null) : null,
      },
    };
  });
}

// Keep incompatible selections in the URL so switching back restores them.
const compatible: Partial<Record<Dimension, string[]>> = {
  domain: ['proposal', 'task'],
  capability: ['proposal', 'task'],
  layer: ['proposal', 'task'],
  register: ['proposal', 'task'],
  scope: ['proposal', 'task'],
  outcome: ['decision', 'early-decision'],
  governance: ['decision', 'early-decision'],
  affected: ['decision', 'early-decision'],
  impact: ['decision', 'early-decision'],
};

const evidenceDimensions = new Set<Dimension>(['priority', 'readiness', 'approval', 'impact', 'activity']);

const values = (row: ListRow, dim: Dimension) => (row.facets[dim].length ? row.facets[dim] : [unknown]);

export function workspaceSelection(rows: ListRow[], params: URLSearchParams, locale: string) {
  const kinds = params.getAll('kind');
  const suspended = dimensions.filter(
    (dim) =>
      params.has(dim) && kinds.length > 0 && compatible[dim] && !kinds.some((kind) => compatible[dim]?.includes(kind)),
  );
  const query = fold(params.get('q')?.trim() ?? '');
  const active = dimensions.filter((dim) => params.has(dim) && !suspended.includes(dim));
  const options = new Map(active.map((dim) => [dim, new Set(params.getAll(dim))]));
  const sorts = params
    .getAll('sort')
    .map((value) => {
      const [field, direction = ''] = value.split(':');
      return sortFields.find((candidate) => candidate === field && ['asc', 'desc'].includes(direction))
        ? { field: field as SortField, descending: direction === 'desc' }
        : null;
    })
    .filter((sort) => sort !== null);
  const defaults: { field: SortField; descending: boolean }[] =
    kinds.length === 1 && kinds[0] === 'decision'
      ? [
          { field: 'queue', descending: false },
          { field: 'impact', descending: true },
        ]
      : kinds.length === 1 && kinds[0] === 'task'
        ? [
            { field: 'dependency', descending: false },
            { field: 'milestone', descending: false },
          ]
        : [];
  const order = sorts.length ? sorts : defaults;
  const collator = new Intl.Collator(locale, { numeric: true, sensitivity: 'base' });
  const matches = (row: ListRow, dim: Dimension) => values(row, dim).some((value) => options.get(dim)?.has(value));
  const context = rows.filter(
    (row) =>
      (!query || row.search.includes(query)) && active.every((dim) => evidenceDimensions.has(dim) || matches(row, dim)),
  );
  const missingEvidence = active.flatMap((dim) => {
    if (!evidenceDimensions.has(dim) || options.get(dim)?.has(unknown)) return [];
    const applicable = context.filter(({ item }) => !compatible[dim] || compatible[dim]?.includes(item.kind));
    const known = applicable.filter((row) => !values(row, dim).includes(unknown)).length;
    return known < applicable.length ? [{ dimension: dim, partial: known > 0 }] : [];
  });
  const result = context
    .filter((row) => active.every((dim) => !evidenceDimensions.has(dim) || matches(row, dim)))
    .sort((a, b) => {
      for (const { field, descending } of order) {
        const left = a.sort[field];
        const right = b.sort[field];
        if (left === null || right === null) {
          if (left !== right) return left === null ? 1 : -1;
          continue;
        }
        const result =
          typeof left === 'number' && typeof right === 'number'
            ? left - right
            : collator.compare(String(left), String(right));
        if (result !== 0) return descending ? -result : result;
      }
      return collator.compare(a.item.sourceId, b.item.sourceId);
    });
  return { rows: result, suspended, missingEvidence };
}

export function workspaceOptions(rows: ListRow[], dim: Dimension): string[] {
  return [...new Set(rows.flatMap((row) => values(row, dim)))].sort();
}

export function workspaceGroups(rows: ListRow[], dimension: Dimension | undefined): Map<string, ListRow[]> {
  const groups = new Map<string, ListRow[]>();
  for (const row of rows) {
    // Use one display group so multi-valued facets never duplicate a record.
    const key = dimension ? values(row, dimension).join(' · ') : '';
    const group = groups.get(key);
    if (group) group.push(row);
    else groups.set(key, [row]);
  }
  return groups;
}
