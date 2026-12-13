import type { SupabaseClient } from '@supabase/supabase-js';

export const priorities = ['critical', 'high', 'medium', 'low'] as const;
export const outcomes = ['approve', 'defer', 'reject', 'discuss'] as const;
export type Priority = (typeof priorities)[number];
export type Outcome = (typeof outcomes)[number];
export type PlanningPatch = {
  priority?: Priority | null;
  outcome?: Outcome | null;
  rationale?: string | null;
  note?: string | null;
};
export type PlanningItem = {
  key: string;
  revision: number;
  priority: Priority | null;
  outcome: Outcome | null;
  rationale: string | null;
  note: string | null;
  updatedAt: number;
};
export type PlanningSnapshot = {
  revision: string;
  planningRevision: number;
  asOf: number;
  items: ReadonlyMap<string, PlanningItem>;
  reconciliationKeys: ReadonlySet<string>;
};
export type PreviewRow = { legacyKey: string; key?: string; reason?: string; outcome?: string; rationale?: string };
export type Preview = { confirmation: string; records: PreviewRow[] };
export type ImportSummary = { imported: number; quarantined: number };

export type PlanningIssue =
  | 'denied'
  | 'stale_source'
  | 'archived'
  | 'stale_revision'
  | 'stale_preview'
  | 'operation_conflict'
  | 'invalid_request'
  | 'offline'
  | 'unconfirmed';

export class PlanningError extends Error {
  constructor(readonly issue: PlanningIssue) {
    super(issue);
  }
}

const errors = new Set([
  'stale_source',
  'stale_revision',
  'stale_preview',
  'operation_conflict',
  'invalid_request',
  'invalid_key',
  'invalid_patch',
  'invalid_export',
]);

function record(value: unknown): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) throw new PlanningError('unconfirmed');
  return value as Record<string, unknown>;
}
function sequence(value: unknown): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0) throw new PlanningError('unconfirmed');
  return value;
}
function string(value: unknown): string {
  if (typeof value !== 'string') throw new PlanningError('unconfirmed');
  return value;
}
function nullable(value: unknown): string | null {
  return value === null ? null : string(value);
}
function choice<T extends string>(value: unknown, allowed: readonly T[]): T | null {
  if (value === null) return null;
  const found = allowed.find((entry) => entry === value);
  if (!found) throw new PlanningError('unconfirmed');
  return found;
}
function timestamp(value: unknown): number {
  const ms = Date.parse(string(value));
  if (!Number.isFinite(ms)) throw new PlanningError('unconfirmed');
  return ms;
}
function readItem(value: unknown): PlanningItem {
  const item = record(value);
  return {
    key: string(item.key),
    revision: sequence(item.revision),
    priority: choice(item.priority, priorities),
    outcome: choice(item.outcome, outcomes),
    note: nullable(item.note),
    rationale: nullable(item.rationale),
    updatedAt: timestamp(item.updatedAt),
  };
}

export type PlanningGateway = ReturnType<typeof planningGateway>;

/** The one authenticated planning API adapter for both dashboard routes. */
export function planningGateway(client: Pick<SupabaseClient, 'rpc'>) {
  async function rpc(name: string, args: Record<string, unknown>) {
    const { data, error, status } = await client.rpc(name, { p_version: 1, ...args });
    if (error || data == null) {
      if (status === 401 || status === 403 || error?.code === '42501') throw new PlanningError('denied');
      // A reconcile of a key the active source no longer has: the record stays archived (no retry can help).
      if (error?.code === '22023' && error.message === 'invalid_key' && name === 'workspace_reconcile_planning') {
        throw new PlanningError('archived');
      }
      if (error?.code === '22023' && errors.has(error.message)) {
        const message = error.message.startsWith('invalid') ? 'invalid_request' : error.message;
        throw new PlanningError(message as PlanningIssue);
      }
      throw new PlanningError('unconfirmed');
    }
    return record(data);
  }

  return {
    async read(revision: string, keys: readonly string[]): Promise<PlanningSnapshot> {
      const items = new Map<string, PlanningItem>();
      const reconciliationKeys = new Set<string>();
      let planningRevision: number | undefined;
      let asOf: number | undefined;
      for (let offset = 0; offset < Math.max(keys.length, 1); offset += 100) {
        const chunk = keys.slice(offset, offset + 100);
        const page = await rpc('workspace_get_planning', {
          p_source_sha: revision,
          p_keys: chunk,
          ...(planningRevision === undefined ? {} : { p_planning_revision: planningRevision }),
        });
        if (page.revision !== revision) throw new PlanningError('stale_source');
        const nextRevision = sequence(page.planningRevision);
        if (planningRevision !== undefined && nextRevision !== planningRevision)
          throw new PlanningError('stale_revision');
        planningRevision = nextRevision;
        asOf ??= timestamp(page.asOf);
        if (!Array.isArray(page.items) || !Array.isArray(page.reconciliationKeys))
          throw new PlanningError('unconfirmed');
        for (const value of page.reconciliationKeys) {
          const key = string(value);
          if (!chunk.includes(key)) throw new PlanningError('unconfirmed');
          reconciliationKeys.add(key);
        }
        for (const value of page.items) {
          const item = readItem(value);
          if (!chunk.includes(item.key) || reconciliationKeys.has(item.key) || items.has(item.key)) {
            throw new PlanningError('unconfirmed');
          }
          items.set(item.key, item);
        }
      }
      if (planningRevision === undefined || asOf === undefined) throw new PlanningError('unconfirmed');
      return { revision, planningRevision, asOf, items, reconciliationKeys };
    },
    async save(source: string, operation: string, key: string, expectedRevision: number, patch: PlanningPatch) {
      await rpc('workspace_mutate_planning', {
        p_source_sha: source,
        p_operation_id: operation,
        p_key: key,
        p_expected_revision: expectedRevision,
        p_patch: patch,
      });
    },
    /** Rebinds a saved item whose source changed to the active source, keeping its values. */
    async reconcile(source: string, operation: string, key: string) {
      const value = await rpc('workspace_reconcile_planning', {
        p_source_sha: source,
        p_operation_id: operation,
        p_key: key,
      });
      if (value.revision !== source) throw new PlanningError('stale_source');
    },
    async preview(source: string, original: string): Promise<Preview> {
      const value = await rpc('workspace_preview_legacy', { p_source_sha: source, p_original: original });
      if (value.revision !== source || !Array.isArray(value.records)) throw new PlanningError('unconfirmed');
      const confirmation = string(value.confirmation);
      if (!/^[0-9a-f]{64}$/.test(confirmation)) throw new PlanningError('unconfirmed');
      const records = value.records.map((raw: unknown): PreviewRow => {
        const row = record(raw);
        return {
          legacyKey: string(row.legacyKey),
          ...(row.key === undefined ? {} : { key: string(row.key) }),
          ...(row.reason === undefined ? {} : { reason: string(row.reason) }),
          ...(row.outcome === undefined ? {} : { outcome: string(row.outcome) }),
          ...(row.rationale === undefined ? {} : { rationale: string(row.rationale) }),
        };
      });
      return { confirmation, records };
    },
    async import(source: string, operation: string, original: string, confirmation: string): Promise<ImportSummary> {
      const value = await rpc('workspace_import_legacy', {
        p_source_sha: source,
        p_operation_id: operation,
        p_original: original,
        p_confirmation: confirmation,
      });
      if (value.revision !== source) throw new PlanningError('stale_source');
      return { imported: sequence(value.imported), quarantined: sequence(value.quarantined) };
    },
  };
}

export async function connectPlanningClient(url: string, publicKey: string) {
  const api = new URL(url);
  if (api.protocol !== 'https:' && !(api.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(api.hostname))) {
    throw new PlanningError('invalid_request');
  }
  const { createClient } = await import('@supabase/supabase-js');
  return createClient(api.href, publicKey, {
    auth: { persistSession: false, autoRefreshToken: true, detectSessionInUrl: false },
    global: { fetch: (input, init) => fetch(input, { ...init, cache: 'no-store' }) },
  });
}
