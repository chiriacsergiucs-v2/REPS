import {
  PlanningError,
  type ImportSummary,
  type PlanningGateway,
  type PlanningIssue,
  type PlanningPatch,
  type PlanningSnapshot,
  type Preview,
} from './planningGateway.ts';
import {
  bulkEligibility,
  bulkPatch,
  bulkStatus,
  type BulkPriority,
  type BulkResult,
  type BulkSkip,
} from './bulkPlanning.ts';

type Scope = { subject: string; revision: string; keys: readonly string[] };
/** WS-16: the last bulk priority change, its per-record results and the records it skipped. */
export type BulkRun = {
  value: BulkPriority;
  results: readonly BulkResult[];
  skipped: readonly BulkSkip[];
  /** Commands sent so far while the run is in progress. */
  progress?: { done: number; total: number } | undefined;
  /** Set when the change (or its retry) was refused before anything was sent. */
  refused?: 'offline' | undefined;
};
type BulkCommand = { key: string; operation: string; expected: number };
type State = {
  phase: 'signed-out' | 'loading' | 'ready' | 'unavailable';
  snapshot?: PlanningSnapshot | undefined;
  issue?: PlanningIssue | undefined;
  busy?: boolean | undefined;
  retry?: boolean | undefined;
  preview?: Preview | undefined;
  imported?: ImportSummary | undefined;
  archived?: ReadonlySet<string> | undefined;
  bulk?: BulkRun | undefined;
};
type Pending = () => Promise<ImportSummary | undefined>;

export class PlanningStore {
  private scope?: Scope | undefined;
  private generation = 0;
  private state: State = { phase: 'signed-out' };
  private listeners = new Set<() => void>();
  private pending?: Pending | undefined;
  private previewOriginal?: string | undefined;
  // WS-16: the exact commands of the last bulk run, kept so a retry repeats the same operations.
  private bulkCommands = new Map<string, BulkCommand & { source: string; value: BulkPriority }>();

  constructor(
    private readonly gateway: PlanningGateway,
    private readonly online = () => typeof navigator === 'undefined' || navigator.onLine !== false,
  ) {}

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  getSnapshot = () => this.state;

  private replace(state: State) {
    this.state = state;
    this.listeners.forEach((listener) => listener());
  }

  setScope(scope?: Scope) {
    if (this.scope?.subject === scope?.subject && this.scope?.revision === scope?.revision) return;
    this.scope = scope;
    this.generation += 1;
    this.pending = undefined;
    this.previewOriginal = undefined;
    this.bulkCommands.clear();
    this.replace({ phase: scope ? 'loading' : 'signed-out' });
    if (scope) void this.refresh();
  }

  private fail(error: unknown, retain: boolean) {
    const issue = error instanceof PlanningError ? error.issue : 'unconfirmed';
    if (issue === 'denied' || issue === 'stale_source' || issue === 'unconfirmed' || issue === 'offline' || !retain) {
      if (issue !== 'unconfirmed' && issue !== 'offline') this.pending = undefined;
      this.previewOriginal = undefined;
      // A bulk run's results stay visible when planning becomes unavailable, so an unconfirmed record can be retried.
      this.replace({ phase: 'unavailable', issue, retry: Boolean(this.pending), bulk: this.state.bulk });
      return;
    }
    this.replace({ ...this.state, busy: false, issue, retry: Boolean(this.pending) });
  }

  async refresh() {
    const scope = this.scope;
    if (!scope || this.state.busy) return;
    const generation = ++this.generation;
    if (!this.online()) {
      this.fail(new PlanningError('offline'), false);
      return;
    }
    try {
      const snapshot = await this.gateway.read(scope.revision, scope.keys);
      if (generation !== this.generation) return;
      this.replace({ ...this.state, phase: 'ready', snapshot, issue: undefined, retry: Boolean(this.pending) });
    } catch (error) {
      if (generation === this.generation) this.fail(error, false);
    }
  }

  async save(key: string, patch: PlanningPatch, expectedRevision?: number) {
    const snapshot = this.state.snapshot;
    if (!snapshot || this.state.busy || this.pending || snapshot.reconciliationKeys.has(key)) return false;
    if (!this.online()) {
      this.fail(new PlanningError('offline'), false);
      return false;
    }
    const operation = crypto.randomUUID();
    const expected = expectedRevision ?? snapshot.items.get(key)?.revision ?? 0;
    this.pending = async () => {
      await this.gateway.save(snapshot.revision, operation, key, expected, patch);
      return undefined;
    };
    return this.runPending();
  }

  async reconcile(key: string) {
    const snapshot = this.state.snapshot;
    if (!snapshot || this.state.busy || this.pending || !snapshot.reconciliationKeys.has(key)) return false;
    if (!this.online()) {
      this.fail(new PlanningError('offline'), false);
      return false;
    }
    const operation = crypto.randomUUID();
    this.pending = async () => {
      try {
        await this.gateway.reconcile(snapshot.revision, operation, key);
      } catch (error) {
        if (error instanceof PlanningError && error.issue === 'archived') {
          this.replace({ ...this.state, archived: new Set([...(this.state.archived ?? []), key]) });
        }
        throw error;
      }
      return undefined;
    };
    return this.runPending();
  }

  /**
   * WS-16: set (or clear to unassigned) the business priority of the selected records, one receipt-backed command per
   * eligible record through the existing planning mutation. Offline refuses before anything is sent; each record ends
   * confirmed, in conflict (with the latest value), failed or unconfirmed (retry repeats the same operation).
   */
  async bulkPriority(keys: Iterable<string>, value: BulkPriority) {
    const scope = this.scope;
    const snapshot = this.state.snapshot;
    if (!scope || !snapshot || this.state.busy || this.pending || this.state.phase !== 'ready') return false;
    const { eligible, skipped } = bulkEligibility(keys, scope.keys, snapshot, scope.revision, this.state.archived);
    if (!this.online()) {
      this.replace({ ...this.state, bulk: { value, results: [], skipped, refused: 'offline' } });
      return false;
    }
    if (!eligible.length) {
      this.replace({ ...this.state, bulk: { value, results: [], skipped } });
      return false;
    }
    this.bulkCommands.clear();
    const commands = eligible.map((key) => ({
      key,
      operation: crypto.randomUUID(),
      expected: snapshot.items.get(key)?.revision ?? 0,
      source: snapshot.revision,
      value,
    }));
    for (const command of commands) this.bulkCommands.set(command.key, command);
    return this.runBulk({ value, results: [], skipped }, commands);
  }

  /** WS-16: repeat the unconfirmed commands of the last bulk run with their original operation ids and bases. */
  async retryBulk() {
    const bulk = this.state.bulk;
    if (!this.scope || !bulk || this.state.busy || this.pending) return false;
    const commands = bulk.results.flatMap((result) => {
      const command = result.status === 'unconfirmed' ? this.bulkCommands.get(result.key) : undefined;
      return command ? [command] : [];
    });
    if (!commands.length) return false;
    if (!this.online()) {
      this.replace({ ...this.state, bulk: { ...bulk, refused: 'offline' } });
      return false;
    }
    return this.runBulk({ ...bulk, refused: undefined }, commands);
  }

  /** Dismisses the last bulk run's results. */
  clearBulk() {
    if (this.state.busy) return;
    this.bulkCommands.clear();
    this.replace({ ...this.state, bulk: undefined });
  }

  private async runBulk(base: BulkRun, commands: (BulkCommand & { source: string; value: BulkPriority })[]) {
    const scope = this.scope;
    const generation = ++this.generation;
    const results = new Map(base.results.map((result) => [result.key, result]));
    const publish = (progress?: BulkRun['progress']) => ({ ...base, results: [...results.values()], progress });
    this.replace({ ...this.state, busy: true, issue: undefined, bulk: publish({ done: 0, total: commands.length }) });
    let done = 0;
    for (const command of commands) {
      if (scope !== this.scope || generation !== this.generation) return false;
      let result: BulkResult;
      if (!this.online()) result = { key: command.key, status: 'unconfirmed', issue: 'offline' };
      else {
        try {
          await this.gateway.save(
            command.source,
            command.operation,
            command.key,
            command.expected,
            bulkPatch(command.value),
          );
          result = { key: command.key, status: 'confirmed' };
        } catch (error) {
          const issue = error instanceof PlanningError ? error.issue : 'unconfirmed';
          result = { key: command.key, status: bulkStatus(issue), issue };
        }
      }
      if (scope !== this.scope || generation !== this.generation) return false;
      if (result.status !== 'unconfirmed') this.bulkCommands.delete(command.key);
      results.set(command.key, result);
      done += 1;
      this.replace({ ...this.state, bulk: publish({ done, total: commands.length }) });
    }
    this.replace({ ...this.state, busy: false, bulk: publish() });
    // refresh() takes one generation of its own; any further one is a newer action whose results must not be overwritten.
    const settled = this.generation;
    await this.refresh();
    if (scope !== this.scope || this.generation > settled + 1) return false;
    // A conflict shows the latest server-confirmed value from the fresh read (unknown when the read failed).
    const latest = this.state.snapshot;
    for (const [key, result] of results) {
      if (result.status === 'conflict' && latest)
        results.set(key, { ...result, latest: latest.items.get(key)?.priority ?? null });
    }
    this.replace({ ...this.state, bulk: publish() });
    return [...results.values()].every((result) => result.status === 'confirmed');
  }

  async previewFile(file: { size: number; arrayBuffer(): Promise<ArrayBuffer> }) {
    const scope = this.scope;
    if (!scope || !this.state.snapshot || this.state.busy || this.pending) return;
    const generation = ++this.generation;
    try {
      if (file.size > 1048576) throw new PlanningError('invalid_request');
      const bytes = await file.arrayBuffer();
      if (scope !== this.scope || generation !== this.generation) return;
      const original = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes);
      await this.preview(original);
    } catch {
      if (scope === this.scope && generation === this.generation)
        this.replace({ ...this.state, preview: undefined, issue: 'invalid_request' });
    }
  }

  async preview(original: string) {
    const snapshot = this.state.snapshot;
    if (!snapshot || this.state.busy || this.pending) return;
    this.previewOriginal = undefined;
    this.replace({ ...this.state, preview: undefined, busy: true, issue: undefined });
    const generation = ++this.generation;
    try {
      const preview = await this.gateway.preview(snapshot.revision, original);
      if (generation !== this.generation) return;
      this.previewOriginal = original;
      this.replace({ ...this.state, preview, busy: false });
    } catch (error) {
      if (generation === this.generation) this.fail(error, true);
    }
  }

  async confirmImport() {
    const { snapshot, preview, busy } = this.state;
    const original = this.previewOriginal;
    if (!snapshot || !preview || original === undefined || this.pending || busy) return;
    const operation = crypto.randomUUID();
    this.pending = () => this.gateway.import(snapshot.revision, operation, original, preview.confirmation);
    await this.runPending();
  }

  async runPending() {
    const command = this.pending;
    if (!command || this.state.busy) return false;
    if (!this.online()) {
      this.fail(new PlanningError('offline'), true);
      return false;
    }
    const generation = ++this.generation;
    this.replace({ ...this.state, busy: true, issue: undefined, retry: false });
    try {
      const imported = await command();
      if (generation !== this.generation) return false;
      this.pending = undefined;
      this.previewOriginal = undefined;
      this.replace({ ...this.state, busy: false, preview: undefined, imported });
      await this.refresh();
      return true;
    } catch (error) {
      if (generation !== this.generation) return false;
      if (!(error instanceof PlanningError) || error.issue === 'unconfirmed') {
        this.fail(error, true);
      } else {
        this.pending = undefined;
        if (error.issue === 'stale_revision') {
          this.replace({ ...this.state, busy: false });
          await this.refresh();
          if (this.generation === generation + 1 && this.state.phase === 'ready') {
            this.replace({ ...this.state, issue: error.issue });
          }
        } else if (error.issue === 'stale_preview') {
          this.previewOriginal = undefined;
          this.replace({ ...this.state, busy: false, issue: 'stale_preview', preview: undefined });
        } else this.fail(error, true);
      }
      return false;
    }
  }
}
