import {
  ViewError,
  captureView,
  type Density,
  type PreferencesBody,
  type SavedPreferences,
  type SavedView,
  type SavedViewGateway,
  type ViewBody,
  type ViewIssue,
} from './savedViews.ts';

export type SavedViewState = {
  phase: 'signed-out' | 'loading' | 'ready' | 'unavailable';
  views: readonly SavedView[];
  preferences?: SavedPreferences | undefined;
  issue?: ViewIssue | undefined;
  busy?: boolean | undefined;
  retry?: boolean | undefined;
  /** The last command the server confirmed. */
  confirmed?: 'saved' | 'deleted' | 'density' | undefined;
};
type Pending = { run: () => Promise<void>; confirmed: NonNullable<SavedViewState['confirmed']> };

/**
 * Server-confirmed saved views and preferences for one signed-in owner, in the style of the planning store: one
 * command at a time, an unconfirmed command is retried with the same operation id and request, and a conflict
 * reloads the latest confirmed values instead of merging.
 */
export class SavedViewStore {
  private subject?: string | undefined;
  private generation = 0;
  private state: SavedViewState = { phase: 'signed-out', views: [] };
  private listeners = new Set<() => void>();
  private pending?: Pending | undefined;

  constructor(
    private readonly gateway: SavedViewGateway,
    private readonly online = () => typeof navigator === 'undefined' || navigator.onLine !== false,
    private readonly newId = () => crypto.randomUUID(),
  ) {}

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  getSnapshot = () => this.state;

  private replace(state: SavedViewState) {
    this.state = state;
    this.listeners.forEach((listener) => listener());
  }

  setScope(subject?: string) {
    if (this.subject === subject) return;
    this.subject = subject;
    this.generation += 1;
    this.pending = undefined;
    this.replace({ phase: subject ? 'loading' : 'signed-out', views: [] });
    if (subject) void this.refresh();
  }

  async refresh() {
    if (!this.subject || this.state.busy) return;
    const generation = ++this.generation;
    if (!this.online()) {
      this.replace({ ...this.state, phase: 'unavailable', issue: 'offline', retry: Boolean(this.pending) });
      return;
    }
    try {
      const { views, preferences } = await this.gateway.list();
      if (generation !== this.generation) return;
      this.replace({
        ...this.state,
        phase: 'ready',
        views,
        preferences,
        issue: undefined,
        retry: Boolean(this.pending),
      });
    } catch (error) {
      if (generation !== this.generation) return;
      const issue = error instanceof ViewError ? error.issue : 'unconfirmed';
      if (issue === 'denied') this.pending = undefined;
      this.replace({ phase: 'unavailable', views: [], issue, retry: Boolean(this.pending) });
    }
  }

  private body(name: string, params: URLSearchParams, density: Density, view?: SavedView): ViewBody {
    return { kind: 'view', name: name.trim(), ...captureView(params), density, preferences: view?.preferences ?? {} };
  }

  /** Saves the current Workspace URL state and density as a new named view. */
  create(name: string, params: URLSearchParams, density: Density) {
    if (!name.trim()) return Promise.resolve(false);
    const body = this.body(name, params, density);
    return this.start(this.newId(), 0, body, 'saved');
  }

  /** Replaces a saved view with the current state, based on the revision this session last confirmed. */
  update(view: SavedView, params: URLSearchParams, density: Density) {
    return this.start(view.id, view.revision, this.body(view.name, params, density, view), 'saved');
  }

  remove(view: SavedView) {
    return this.start(view.id, view.revision, null, 'deleted');
  }

  /** Synchronizes the owner's density preference across sessions (WS-AC-15-02). */
  setDensity(density: Density) {
    const current = this.state.preferences;
    const body: PreferencesBody = { kind: 'preferences', density, preferences: current?.preferences ?? {} };
    return this.start(current?.id ?? this.newId(), current?.revision ?? 0, body, 'density');
  }

  private start(
    id: string,
    expected: number,
    body: ViewBody | PreferencesBody | null,
    confirmed: Pending['confirmed'],
  ) {
    if (this.state.phase !== 'ready' || this.state.busy || this.pending) return Promise.resolve(false);
    const operation = this.newId();
    this.pending = { run: () => this.gateway.save(operation, id, expected, body), confirmed };
    return this.runPending();
  }

  async runPending() {
    const command = this.pending;
    if (!command || this.state.busy) return false;
    if (!this.online()) {
      this.replace({ ...this.state, issue: 'offline', retry: true });
      return false;
    }
    const generation = ++this.generation;
    this.replace({ ...this.state, busy: true, issue: undefined, retry: false, confirmed: undefined });
    try {
      await command.run();
      if (generation !== this.generation) return false;
      this.pending = undefined;
      this.replace({ ...this.state, busy: false, confirmed: command.confirmed });
      await this.refresh();
      return true;
    } catch (error) {
      if (generation !== this.generation) return false;
      const issue = error instanceof ViewError ? error.issue : 'unconfirmed';
      if (issue === 'unconfirmed') {
        // The server may have applied it: only the same operation may be sent again.
        this.replace({ ...this.state, busy: false, issue, retry: true });
        return false;
      }
      this.pending = undefined;
      if (issue === 'stale_revision' || issue === 'archived') {
        // Another session changed or removed this view: show its latest confirmed state, never merge.
        this.replace({ ...this.state, busy: false });
        await this.refresh();
        if (this.state.phase === 'ready') this.replace({ ...this.state, issue });
      } else if (issue === 'denied') {
        this.replace({ phase: 'unavailable', views: [], issue });
      } else this.replace({ ...this.state, busy: false, issue });
      return false;
    }
  }
}
