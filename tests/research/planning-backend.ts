// An in-memory stand-in for the private planning read and mutation (WS-C-04, WS-C-05) that follows
// `workspace_mutate_planning` in 20261213121500_workspace_private_planning.sql: owner guard, patch validation, per-item
// revision check, a field merge that keeps every field the patch does not name, and receipts keyed by operation id
// (same request replays the stored response, a different request is `operation_conflict`). It carries no authority
// and proves the dashboard's behaviour only; the SQL tests prove the server.
export type PlanningRow = {
  key: string;
  revision: number;
  priority: string | null;
  outcome: string | null;
  rationale: string | null;
  note: string | null;
  updatedAt: string;
};
type Reply = { data: unknown; status: number; error: { code: string; message: string } | null };

const fail = (message: string): Reply => ({ data: null, status: 400, error: { code: '22023', message } });
const fields = ['priority', 'outcome', 'rationale', 'note'] as const;

export function planningBackend(revision: string, sourceKeys: readonly string[]) {
  const rows = new Map<string, PlanningRow>();
  const receipts = new Map<string, { digest: string; response: unknown }>();
  const reconciliation = new Set<string>();
  const calls: { name: string; args: Record<string, unknown> }[] = [];
  const state = {
    planningRevision: 0,
    owner: true,
    // Keys whose next mutation is applied but whose answer is lost on the way back (an uncertain result).
    dropAnswer: new Set<string>(),
    // Keys whose next mutation fails before reaching the server.
    networkError: new Set<string>(),
  };

  function mutate(args: Record<string, unknown>): Reply {
    const key = args.p_key as string;
    const patch = args.p_patch as Record<string, unknown>;
    const operation = args.p_operation_id as string;
    if (Object.keys(patch).some((field) => !(fields as readonly string[]).includes(field)))
      return fail('invalid_patch');
    if (
      patch.priority !== undefined &&
      patch.priority !== null &&
      !['critical', 'high', 'medium', 'low'].includes(patch.priority as string)
    ) {
      return fail('invalid_patch');
    }
    const digest = JSON.stringify(['mutate', args.p_source_sha, key, args.p_expected_revision, patch]);
    const receipt = receipts.get(operation);
    if (receipt)
      return receipt.digest === digest
        ? { data: receipt.response, status: 200, error: null }
        : fail('operation_conflict');
    if (args.p_source_sha !== revision) return fail('stale_source');
    if (!sourceKeys.includes(key)) return fail('invalid_key');
    if (reconciliation.has(key)) return fail('stale_source');
    const prior = rows.get(key);
    if (args.p_expected_revision !== (prior?.revision ?? 0)) return fail('stale_revision');
    state.planningRevision += 1;
    const next: PlanningRow = {
      key,
      priority: null,
      outcome: null,
      rationale: null,
      note: null,
      ...prior,
      ...(patch as Partial<PlanningRow>),
      revision: state.planningRevision,
      updatedAt: '2026-12-14T09:30:00Z',
    };
    rows.set(key, next);
    const response = { revision, planningRevision: state.planningRevision, item: next };
    receipts.set(operation, { digest, response });
    return { data: response, status: 200, error: null };
  }

  async function rpc(name: string, args: Record<string, unknown>): Promise<Reply> {
    calls.push({ name, args });
    if (!state.owner) return { data: null, status: 403, error: { code: '42501', message: 'permission denied' } };
    if (name === 'workspace_mutate_planning') {
      const key = args.p_key as string;
      if (state.networkError.delete(key)) return { data: null, status: 0, error: { code: '', message: 'network' } };
      const reply = mutate(args);
      if (state.dropAnswer.delete(key)) return { data: null, status: 0, error: { code: '', message: 'network' } };
      return reply;
    }
    if (name === 'workspace_get_planning') {
      if (args.p_source_sha !== revision) return fail('stale_source');
      const keys = args.p_keys as string[];
      return {
        data: {
          revision,
          planningRevision: state.planningRevision,
          asOf: '2026-12-14T10:00:00Z',
          items: [...rows.values()].filter((row) => keys.includes(row.key) && !reconciliation.has(row.key)),
          reconciliationKeys: [...reconciliation].filter((key) => keys.includes(key)),
        },
        status: 200,
        error: null,
      };
    }
    return fail('invalid_request');
  }

  /** Another session's confirmed save, outside this client. */
  function seed(row: Omit<PlanningRow, 'revision' | 'updatedAt'> & { updatedAt?: string }) {
    state.planningRevision += 1;
    rows.set(row.key, { updatedAt: '2026-12-14T08:00:00Z', ...row, revision: state.planningRevision });
  }

  const mutations = () => calls.filter((call) => call.name === 'workspace_mutate_planning');
  return { rows, reconciliation, calls, state, rpc, seed, mutations };
}
