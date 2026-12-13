import {
  PlanningError,
  type ImportSummary,
  type PlanningGateway,
  type PlanningIssue,
  type PlanningPatch,
  type PlanningSnapshot,
  type Preview,
} from './planningGateway.ts';

type Scope = { subject: string; revision: string; keys: readonly string[] };
type State = {
  phase: 'signed-out' | 'loading' | 'ready' | 'unavailable';
  snapshot?: PlanningSnapshot | undefined;
  issue?: PlanningIssue | undefined;
  busy?: boolean | undefined;
  retry?: boolean | undefined;
  preview?: Preview | undefined;
  imported?: ImportSummary | undefined;
  archived?: ReadonlySet<string> | undefined;
};
type Pending = () => Promise<ImportSummary | undefined>;

export class PlanningStore {
  private scope?: Scope | undefined;
  private generation = 0;
  private state: State = { phase: 'signed-out' };
  private listeners = new Set<() => void>();
  private pending?: Pending | undefined;
  private previewOriginal?: string | undefined;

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
    this.replace({ phase: scope ? 'loading' : 'signed-out' });
    if (scope) void this.refresh();
  }

  private fail(error: unknown, retain: boolean) {
    const issue = error instanceof PlanningError ? error.issue : 'unconfirmed';
    if (issue === 'denied' || issue === 'stale_source' || issue === 'unconfirmed' || issue === 'offline' || !retain) {
      if (issue !== 'unconfirmed' && issue !== 'offline') this.pending = undefined;
      this.previewOriginal = undefined;
      this.replace({ phase: 'unavailable', issue, retry: Boolean(this.pending) });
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
