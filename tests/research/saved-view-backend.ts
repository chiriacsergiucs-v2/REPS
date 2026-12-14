// WS-15 test double: an in-memory saved-view backend with the same request and response contract as
// public.workspace_list_views and public.workspace_save_view (supabase/migrations/20261214090000_workspace_saved_views.sql):
// owner-only rows, receipts per operation id, expected-revision conflicts, unique names and one preferences row.
// Two clients created for the same subject act as two sessions on two devices. Synthetic data only.
type Row = {
  id: string;
  subject: string;
  kind: 'view' | 'preferences';
  name: string | null;
  queryVersion: number | null;
  query: Record<string, string[]> | null;
  density: string;
  preferences: Record<string, unknown>;
  revision: number;
  deleted: boolean;
  updatedAt: string;
};
type Reply = { data: unknown; error: { code: string; message: string } | null; status: number };

const fail = (code: string, message: string, status = 400): Reply => ({ data: null, error: { code, message }, status });

export function savedViewBackend(owner = 'synthetic-owner') {
  const rows = new Map<string, Row>();
  const receipts = new Map<string, { digest: string; response: unknown }>();
  const calls: { subject: string; name: string; args: Record<string, unknown> }[] = [];
  let clock = Date.parse('2026-12-14T09:00:00Z');
  let revoked = false;

  const response = (row: Row) => ({
    id: row.id,
    kind: row.kind,
    name: row.name,
    queryVersion: row.queryVersion,
    query: row.query,
    density: row.density,
    preferences: row.preferences,
    revision: row.revision,
    deleted: row.deleted,
    updatedAt: row.updatedAt,
  });

  function call(subject: string, name: string, args: Record<string, unknown>): Reply {
    calls.push({ subject, name, args: structuredClone(args) });
    if (subject !== owner || revoked) return fail('42501', 'Workspace access denied', 403);
    if (args.p_version !== 1) return fail('22023', 'invalid_request');
    if (name === 'workspace_list_views') {
      const views = [...rows.values()]
        .filter((row) => row.subject === subject && !row.deleted)
        .sort((a, b) => a.kind.localeCompare(b.kind) || (a.name ?? '').localeCompare(b.name ?? ''))
        .map(response);
      return { data: { asOf: new Date(clock).toISOString(), views }, error: null, status: 200 };
    }
    if (name !== 'workspace_save_view') return fail('PGRST202', 'unknown function', 404);
    const {
      p_operation_id: operation,
      p_view_id: id,
      p_expected_revision: expected,
      p_view: view,
    } = args as {
      p_operation_id: string;
      p_view_id: string;
      p_expected_revision: number;
      p_view: (Omit<Row, 'id' | 'subject' | 'revision' | 'deleted' | 'updatedAt'> & { kind: string }) | null;
    };
    const digest = JSON.stringify([id, expected, view]);
    const receipt = receipts.get(`${subject}:${operation}`);
    if (receipt)
      return receipt.digest === digest
        ? { data: receipt.response, error: null, status: 200 }
        : fail('22023', 'operation_conflict');
    if (view && !['compact', 'comfortable'].includes(view.density)) return fail('22023', 'invalid_view');
    const prior = rows.get(id);
    if (expected !== (prior?.revision ?? 0)) return fail('22023', 'stale_revision');
    if (prior?.deleted || (!prior && !view) || (prior && view && prior.kind !== view.kind)) {
      return fail('22023', 'invalid_key');
    }
    if (view?.kind === 'preferences' && [...rows.values()].some((row) => row.kind === 'preferences' && row.id !== id)) {
      return fail('22023', 'stale_revision');
    }
    if (
      view?.kind === 'view' &&
      [...rows.values()].some(
        (row) =>
          row.kind === 'view' && !row.deleted && row.id !== id && row.name?.toLowerCase() === view.name?.toLowerCase(),
      )
    ) {
      return fail('22023', 'duplicate_name');
    }
    clock += 1000;
    const saved: Row = view
      ? {
          id,
          subject,
          kind: view.kind as Row['kind'],
          name: view.kind === 'view' ? view.name : null,
          queryVersion: view.kind === 'view' ? view.queryVersion : null,
          query: view.kind === 'view' ? structuredClone(view.query) : null,
          density: view.density,
          preferences: structuredClone(view.preferences),
          revision: (prior?.revision ?? 0) + 1,
          deleted: false,
          updatedAt: new Date(clock).toISOString(),
        }
      : {
          ...(prior as Row),
          deleted: true,
          revision: (prior as Row).revision + 1,
          updatedAt: new Date(clock).toISOString(),
        };
    rows.set(id, saved);
    const reply = { view: response(saved) };
    receipts.set(`${subject}:${operation}`, { digest, response: reply });
    return { data: reply, error: null, status: 200 };
  }

  return {
    rows,
    calls,
    revoke: () => {
      revoked = true;
    },
    /** Stores a row as an older or newer client would have written it. */
    seed(row: Omit<Row, 'subject' | 'deleted' | 'updatedAt'>) {
      rows.set(row.id, { ...row, subject: owner, deleted: false, updatedAt: new Date(clock).toISOString() });
    },
    /** One session's client; `rpc` has the backend client's shape. */
    client(subject = owner) {
      return { rpc: async (name: string, args: Record<string, unknown>) => call(subject, name, args) };
    },
  };
}
