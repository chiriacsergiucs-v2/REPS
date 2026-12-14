// WS-15 saved Workspace views and synchronized preferences. A view stores the Workspace URL query with the query
// schema version it was saved under; restoring it applies only the fields this version knows and reports every other
// field as suspended (WS-AC-15-03), so nothing is silently dropped or applied. The backend is the private planning
// API (supabase/migrations/20261214090000_workspace_saved_views.sql), reached through the client from network.ts.
import type { BackendClient } from './network.ts';
import { dimensions, sortFields } from './workspaceList.ts';

/** The query schema version this client writes and restores. */
export const queryVersion = 1;
export const densities = ['compact', 'comfortable'] as const;
export type Density = (typeof densities)[number];
export const defaultDensity: Density = 'comfortable';
/** Optional row columns a view can show next to each record's ID and title. */
export const columns = ['kind', 'domain', 'milestone', 'priority', 'readiness', 'effort'] as const;
export type Column = (typeof columns)[number];

export type ViewQuery = Readonly<Record<string, readonly string[]>>;
export type SavedView = {
  id: string;
  name: string;
  queryVersion: number;
  query: ViewQuery;
  density: Density;
  preferences: Readonly<Record<string, unknown>>;
  revision: number;
  updatedAt: number;
};
export type SavedPreferences = {
  id: string;
  density: Density;
  preferences: Readonly<Record<string, unknown>>;
  revision: number;
  updatedAt: number;
};
type Preferences = Readonly<Record<string, unknown>>;
export type ViewBody = {
  kind: 'view';
  name: string;
  queryVersion: number;
  query: ViewQuery;
  density: Density;
  preferences: Preferences;
};
// Preferences another client wrote are sent back unchanged, so no client drops what it does not know.
export type PreferencesBody = { kind: 'preferences'; density: Density; preferences: Preferences };
export type SuspendedField = {
  key: string;
  values: readonly string[];
  reason: 'unknownField' | 'unknownValue' | 'unsupportedVersion';
};

// The drawer trail and the graph's centred record are navigation, not view settings.
const transient = new Set(['item', 'focus']);
const single = new Set(['q', 'group', 'then', 'layout']);
const known = new Set<string>(['q', 'sort', 'group', 'then', 'col', 'layout', ...dimensions]);
const isDimension = (value: string) => (dimensions as readonly string[]).includes(value);
const isSort = (value: string) => {
  const [field = '', direction = '', ...rest] = value.split(':');
  return rest.length === 0 && (sortFields as readonly string[]).includes(field) && ['asc', 'desc'].includes(direction);
};
const isColumn = (value: string) => (columns as readonly string[]).includes(value);
/** WS-17: how the Workspace shows the matching records. The list is the default and is not written to the URL. */
export const layouts = ['list', 'board', 'graph'] as const;
export type Layout = (typeof layouts)[number];
const isLayout = (value: string) => (layouts as readonly string[]).includes(value);

/** The current Workspace URL state as a versioned view query. */
export function captureView(params: URLSearchParams): { queryVersion: number; query: ViewQuery } {
  const query: Record<string, string[]> = {};
  for (const [key, value] of params) {
    if (transient.has(key)) continue;
    (query[key] ??= []).push(value);
  }
  return { queryVersion, query };
}

/** The URL state of a saved view, and every saved field this client does not apply, with the reason. */
export function restoreView(view: Pick<SavedView, 'queryVersion' | 'query'>): {
  params: URLSearchParams;
  suspended: SuspendedField[];
} {
  const params = new URLSearchParams();
  const suspended: SuspendedField[] = [];
  for (const [key, values] of Object.entries(view.query)) {
    if (view.queryVersion !== queryVersion) {
      suspended.push({ key, values, reason: 'unsupportedVersion' });
      continue;
    }
    if (!known.has(key) || transient.has(key)) {
      suspended.push({ key, values, reason: 'unknownField' });
      continue;
    }
    const valid = (value: string) =>
      key === 'sort'
        ? isSort(value)
        : key === 'group' || key === 'then'
          ? isDimension(value)
          : key === 'col'
            ? isColumn(value)
            : key === 'layout'
              ? isLayout(value)
              : true;
    const accepted = values.filter(valid).slice(0, single.has(key) ? 1 : undefined);
    const rejected = values.filter((value, index) => !valid(value) || (single.has(key) && index > 0));
    accepted.forEach((value) => params.append(key, value));
    if (rejected.length) suspended.push({ key, values: rejected, reason: 'unknownValue' });
  }
  return { params, suspended };
}

/** Columns selected in the URL, in the fixed column order. */
export function viewColumns(params: URLSearchParams): Column[] {
  const selected = new Set(params.getAll('col'));
  return columns.filter((column) => selected.has(column));
}

export type ViewIssue =
  | 'denied'
  | 'stale_revision'
  | 'archived'
  | 'duplicate_name'
  | 'operation_conflict'
  | 'invalid_request'
  | 'offline'
  | 'unconfirmed';

export class ViewError extends Error {
  constructor(readonly issue: ViewIssue) {
    super(issue);
  }
}

function record(value: unknown): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) throw new ViewError('unconfirmed');
  return value as Record<string, unknown>;
}
function string(value: unknown): string {
  if (typeof value !== 'string') throw new ViewError('unconfirmed');
  return value;
}
function positive(value: unknown): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 1) throw new ViewError('unconfirmed');
  return value;
}
function density(value: unknown): Density {
  const found = densities.find((entry) => entry === value);
  if (!found) throw new ViewError('unconfirmed');
  return found;
}
function timestamp(value: unknown): number {
  const ms = Date.parse(string(value));
  if (!Number.isFinite(ms)) throw new ViewError('unconfirmed');
  return ms;
}
function query(value: unknown): ViewQuery {
  const entries = Object.entries(record(value)).map(([key, values]): [string, string[]] => {
    if (!Array.isArray(values)) throw new ViewError('unconfirmed');
    return [key, values.map(string)];
  });
  return Object.fromEntries(entries);
}

type Parsed = { view: SavedView } | { preferences: SavedPreferences };
function readView(value: unknown): Parsed {
  const row = record(value);
  if (row.deleted !== false) throw new ViewError('unconfirmed');
  const common = {
    id: string(row.id),
    density: density(row.density),
    preferences: record(row.preferences),
    revision: positive(row.revision),
    updatedAt: timestamp(row.updatedAt),
  };
  if (row.kind === 'preferences') return { preferences: common };
  if (row.kind !== 'view') throw new ViewError('unconfirmed');
  return {
    view: { ...common, name: string(row.name), queryVersion: positive(row.queryVersion), query: query(row.query) },
  };
}

const issues = new Set(['stale_revision', 'operation_conflict', 'duplicate_name']);

export type SavedViewGateway = ReturnType<typeof savedViewGateway>;

/** Saved-view commands of the authenticated planning API; same version, receipts and typed errors as planning. */
export function savedViewGateway(client: Pick<BackendClient, 'rpc'>) {
  async function rpc(name: string, args: Record<string, unknown>) {
    const { data, error, status } = await client.rpc(name, { p_version: 1, ...args });
    if (error || data == null) {
      if (status === 401 || status === 403 || error?.code === '42501') throw new ViewError('denied');
      if (error?.code === '22023' && error.message === 'invalid_key') throw new ViewError('archived');
      if (error?.code === '22023' && issues.has(error.message)) throw new ViewError(error.message as ViewIssue);
      if (error?.code === '22023') throw new ViewError('invalid_request');
      throw new ViewError('unconfirmed');
    }
    return record(data);
  }

  return {
    async list(): Promise<{ views: SavedView[]; preferences?: SavedPreferences; asOf: number }> {
      const value = await rpc('workspace_list_views', {});
      if (!Array.isArray(value.views)) throw new ViewError('unconfirmed');
      const views: SavedView[] = [];
      let preferences: SavedPreferences | undefined;
      for (const entry of value.views) {
        const parsed = readView(entry);
        if ('view' in parsed) views.push(parsed.view);
        else if (preferences) throw new ViewError('unconfirmed');
        else preferences = parsed.preferences;
      }
      return { views, asOf: timestamp(value.asOf), ...(preferences ? { preferences } : {}) };
    },
    /** Creates (expected revision 0), replaces or, with a null body, deletes one view. */
    async save(operation: string, id: string, expectedRevision: number, body: ViewBody | PreferencesBody | null) {
      const value = await rpc('workspace_save_view', {
        p_operation_id: operation,
        p_view_id: id,
        p_expected_revision: expectedRevision,
        p_view: body,
      });
      const view = record(value.view);
      if (view.id !== id) throw new ViewError('unconfirmed');
    },
  };
}
