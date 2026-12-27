// The dashboard host's state, once for the web and the Expo app (F-098, ADR-033, Tasks 758, 759, 791). It shows the device
// copy at once and the server copy when it arrives; the server wins (ADR-033 decision 6). Every change goes through the
// shared model (C-PL-06) and is saved by C-ID-14 with the base revision; a stale base loads the saved version with the
// conflict message (AC-F098-08). Reconcile drops what this build or account can no longer show and the user is told
// (AC-F098-05). One operation id per "Gata", reused on retry until a definitive answer (BR-019).
//
// React-free: the platform hands in the same-device store, the operation-id factory and a loader for the reading and
// wording code (on demand on the web, D-481); each app's `useDashboard` reads it through `useSyncExternalStore`. In data/,
// not model/: it carries the shared dashboard model's types and drives the identity data (EN-4).
import type { Result } from '@reps/shared/result';
import type { ConnectionGrants, DashboardLayout, Surface, WidgetRegistry } from '@reps/shared/dashboard';
import type { AccountId, OperationId } from '@reps/shared/ids';
import type { CommandError } from '@reps/backend';
import type { StaleRevision } from '@reps/shared/errors';
import type { DashboardLayoutRecord, LayoutRefusal } from './layout-types.ts';

/** The device record: the last known layout of each surface of one account (it holds no journal content). */
export type CachedLayouts = { accountId: AccountId; layouts: Partial<Record<Surface, DashboardLayoutRecord>> };

/** The part of the same-device store port (`@reps/device` `AccountDraftStore`) the dashboard uses. */
export interface DashboardLayoutStore {
  get<D extends { accountId: AccountId }>(accountId: AccountId): Promise<Result<D | null, unknown>>;
  put<D extends { accountId: AccountId }>(record: D): Promise<unknown>;
}

/** What reading a stored record needs: the build's offer, the default and the account's connections (AC-F098-12). */
export type DashboardReadContext = {
  registry: WidgetRegistry;
  known: WidgetRegistry;
  enabled: ReadonlySet<string>;
  fallback: DashboardLayout;
  titleOf: (type: string) => string;
  connections?: readonly ConnectionGrants[];
};

/** The app's reading and wording code (it holds the visible text, so it stays in the app). */
export type DashboardSync = {
  readRecord(
    record: DashboardLayoutRecord,
    context: DashboardReadContext,
  ): { layout: DashboardLayout; message: string | null };
  saveMessage(error: { kind: string; code?: string }): string;
};

export type DashboardPlatform = {
  layoutStore: DashboardLayoutStore;
  newOperationId: () => OperationId;
  /** Resolves the reading and wording code; a rejection on read keeps the default layout. */
  loadSync: () => Promise<DashboardSync>;
};

/** The part of `IdentityData` the dashboard uses: C-ID-13 and C-ID-14. */
export interface DashboardLayoutData {
  getDashboardLayout(input: { surface: Surface }): Promise<Result<DashboardLayoutRecord | null, unknown>>;
  setDashboardLayout(
    input: { surface: Surface; layout: DashboardLayout; baseRevision: number | null },
    opts: { operationId: OperationId; accountId: AccountId },
  ): Promise<Result<DashboardLayoutRecord, CommandError<LayoutRefusal | StaleRevision<DashboardLayoutRecord>>>>;
}

/** The inputs of one render: what to read and save, and against which offer. */
export type DashboardContext = {
  surface: Surface;
  accountId: AccountId;
  identity: DashboardLayoutData;
  registry: WidgetRegistry;
  known: WidgetRegistry;
  enabled: ReadonlySet<string>;
  titleOf: (type: string) => string;
  /** The surface's default layout in this build. */
  fallback: DashboardLayout;
  /** Trainer home: the account's connections, read before a stored layout is shown (AC-F098-12); null when unreadable. */
  connections?: () => Promise<readonly ConnectionGrants[] | null>;
};

/** One immutable value per change, so `useSyncExternalStore` sees the same object until something changes. */
export type DashboardSnapshot = {
  /** The layout shown outside edit mode. */
  shown: DashboardLayout;
  /** The edit in progress; null outside edit mode. */
  draft: DashboardLayout | null;
  saving: boolean;
  message: string | null;
  focus: { widgetId: string } | null;
  /** Whether the edit in progress has a step to take back or to repeat (ADR-054). */
  canUndo: boolean;
  canRedo: boolean;
};

/** Steps kept while editing; the oldest drops first. */
const HISTORY = 50;

export type DashboardController = {
  subscribe(listener: () => void): () => void;
  getSnapshot(): DashboardSnapshot;
  /** Reads the device copy, then the server copy; the returned function stops a read still in flight. */
  load(context: DashboardContext): () => void;
  edit(): void;
  change(next: DashboardLayout, focusId: string | null): void;
  reset(fallback: DashboardLayout): void;
  cancel(): void;
  undo(): void;
  redo(): void;
  done(context: DashboardContext): Promise<void>;
};

/** Structural equality of plain data (a layout is JSON: objects, arrays, strings, numbers, booleans, null). */
function sameData(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const left = a as Record<string, unknown>;
  const right = b as Record<string, unknown>;
  const keys = Object.keys(left);
  if (keys.length !== Object.keys(right).length) return false;
  return keys.every((key) => Object.hasOwn(right, key) && sameData(left[key], right[key]));
}

/** One write queue for every controller in this bundle (see `remember`). */
let writes: Promise<void> = Promise.resolve();

export function createDashboardController(
  platform: DashboardPlatform,
  initial: { accountId: AccountId; fallback: DashboardLayout },
): DashboardController {
  const { layoutStore, newOperationId, loadSync } = platform;
  let snapshot: DashboardSnapshot = {
    shown: initial.fallback,
    draft: null,
    saving: false,
    message: null,
    focus: null,
    canUndo: false,
    canRedo: false,
  };
  /** The drafts before and after the current one, for undo and redo of the edit in progress. */
  let past: DashboardLayout[] = [];
  let future: DashboardLayout[] = [];
  const listeners = new Set<() => void>();
  let revision: number | null = null;
  let operation: OperationId | null = null;
  let cache: CachedLayouts = { accountId: initial.accountId, layouts: {} };
  /** A newer read left out because an edit was open; "Renunță" applies it. */
  let skipped: { context: DashboardContext; record: DashboardLayoutRecord } | null = null;

  /** The default last shown. A default that grows (its widgets load after first paint) replaces it (ADR-053). */
  let defaultShown = initial.fallback;

  /** A patch that changes nothing keeps the snapshot and tells no one, so a repeated read does not render again. */
  const set = (patch: Partial<DashboardSnapshot>) => {
    const keys = Object.keys(patch) as (keyof DashboardSnapshot)[];
    if (keys.every((key) => patch[key] === snapshot[key])) return;
    snapshot = { ...snapshot, ...patch };
    for (const listener of listeners) listener();
  };

  /**
   * A stored record as the user sees it: reconciled, then checked; a layout this build cannot show is the default.
   * Answers whether the record was applied.
   */
  const apply = async (context: DashboardContext, record: DashboardLayoutRecord, fromRead = false) => {
    const { readRecord } = await loadSync();
    const grants = context.connections ? await context.connections() : [];
    // Connections unreadable: a pinned widget cannot be checked and a layout shown without it could be saved over the
    // stored one, so nothing is applied: the default stays, the revision stays unknown and a save answers with the
    // stored layout instead of overwriting it (AC-F098-08, AC-F098-12).
    if (grants === null) return false;
    const read = readRecord(record, {
      registry: context.registry,
      known: context.known,
      enabled: context.enabled,
      fallback: context.fallback,
      titleOf: context.titleOf,
      connections: grants,
    });
    // A read older than what is already known (a late answer, an old device copy) changes nothing.
    if (fromRead && revision !== null && record.revision < revision) return false;
    // A read that answers while an edit is open with another layout than the one the draft was copied from is left out:
    // keeping the older revision makes the save answer stale_revision instead of overwriting it (AC-F098-08).
    if (fromRead && snapshot.draft !== null && !sameData(snapshot.shown, read.layout)) {
      skipped = { context, record };
      return false;
    }
    if (skipped && skipped.record.revision <= record.revision) skipped = null;
    revision = record.revision;
    // The same layout read again keeps the shown object, so an unchanged read is not a change (see `set`).
    set({ shown: sameData(snapshot.shown, read.layout) ? snapshot.shown : read.layout, message: read.message });
    return true;
  };

  /** A new step of the edit: the current draft joins the past and nothing is left to repeat. */
  const step = (next: DashboardLayout, focus: DashboardSnapshot['focus']) => {
    if (snapshot.draft) past = [...past, snapshot.draft].slice(-HISTORY);
    future = [];
    operation = null;
    set({ draft: next, focus, canUndo: past.length > 0, canRedo: false });
  };

  const forget = () => {
    past = [];
    future = [];
    set({ canUndo: false, canRedo: false });
  };

  /** Moves one draft from one side of the history to the current one. */
  const travel = (back: boolean) => {
    const draft = snapshot.draft;
    const to = back ? past[past.length - 1] : future[future.length - 1];
    if (snapshot.saving || !draft || !to) return;
    past = back ? past.slice(0, -1) : [...past, draft];
    future = back ? [...future, draft] : future.slice(0, -1);
    operation = null;
    set({ draft: to, focus: null, canUndo: past.length > 0, canRedo: future.length > 0 });
  };

  /**
   * Keeps a surface's record in the device copy. The stored copy is read again right before the write, because another
   * surface's controller (Journal, Trainer home) may have saved its own record since this one was loaded: merging into
   * this controller's own snapshot would write that record away. Writes of every controller run one after another.
   */
  const remember = (context: DashboardContext, record: DashboardLayoutRecord) => {
    cache = { accountId: context.accountId, layouts: { ...cache.layouts, [context.surface]: record } };
    writes = writes
      .then(async () => {
        const stored = await layoutStore.get<CachedLayouts>(context.accountId);
        const others =
          stored.ok && stored.value && stored.value.accountId === context.accountId ? stored.value.layouts : {};
        cache = { accountId: context.accountId, layouts: { ...others, [context.surface]: record } };
        await layoutStore.put<CachedLayouts>(cache);
      })
      .catch(() => {
        // The device copy is a cache: a failed write leaves the server record as the source.
      });
  };

  return {
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    getSnapshot: () => snapshot,
    load(context) {
      let live = true;
      void (async () => {
        // A device store that cannot be read is no copy.
        const cached = await layoutStore.get<CachedLayouts>(context.accountId).then(
          (local) => (local.ok ? local.value : null),
          () => null,
        );
        if (!live) return;
        if (cached) cache = cached;
        const copy = cached?.layouts[context.surface];
        // The default is published only when no copy takes its place: a customised home would otherwise flash the
        // default widgets and fire their reads.
        const copied = copy ? await apply(context, copy, true).catch(() => false) : false;
        if (!live) return;
        if (!copied && snapshot.shown === defaultShown && snapshot.draft === null) set({ shown: context.fallback });
        defaultShown = context.fallback;
        const server = await context.identity.getDashboardLayout({ surface: context.surface });
        if (!live || !server.ok) return;
        if (server.value) {
          await apply(context, server.value, true);
          // A late answer older than what is known must not replace the newer device copy.
          if (revision === null || server.value.revision >= revision) remember(context, server.value);
        }
      })().catch(() => {
        // The reading code did not load (a chunk not yet cached, offline): the default layout stays, nothing is lost.
      });
      return () => {
        live = false;
      };
    },
    edit() {
      forget();
      set({ message: null, draft: snapshot.shown });
    },
    change(next, focusId) {
      // The save in flight carries the draft as it was sent and closes edit mode: a later change would be lost.
      if (snapshot.saving) return;
      // A changed draft is a new save: an operation id kept after a transport failure belongs to the earlier draft.
      step(next, focusId ? { widgetId: focusId } : null);
    },
    reset(fallback) {
      if (snapshot.saving) return;
      step(fallback, snapshot.focus);
    },
    undo: () => travel(true),
    redo: () => travel(false),
    cancel() {
      // A sent save cannot be called back.
      if (snapshot.saving) return;
      operation = null;
      forget();
      set({ draft: null });
      const left = skipped;
      skipped = null;
      // A failure to load the reading code keeps what is shown, as in `load`.
      if (left) void apply(left.context, left.record, true).catch(() => {});
    },
    async done(context) {
      const draft = snapshot.draft;
      if (!draft) return;
      const operationId = operation ?? newOperationId();
      operation = operationId;
      set({ saving: true });
      // `saving` stays set until the answer is applied and the draft closed: a change made in between would be dropped.
      try {
        const saved = await context.identity.setDashboardLayout(
          { surface: context.surface, layout: draft, baseRevision: revision },
          { operationId, accountId: context.accountId },
        );
        if (saved.ok) {
          operation = null;
          // The layout the person just built is shown and its revision is the base of the next save, even when the
          // connections cannot be read again for the check in `apply` (A5-7): otherwise the old layout shows and the
          // next save answers stale_revision.
          revision = saved.value.revision;
          set({ shown: draft, message: null });
          await apply(context, saved.value);
          remember(context, saved.value);
          forget();
          set({ draft: null, saving: false });
          return;
        }
        const error = saved.error;
        if (error.kind === 'stale_revision') {
          operation = null;
          await apply(context, error.current);
          remember(context, error.current);
          forget();
          set({ draft: null, saving: false });
          set({ message: (await loadSync()).saveMessage(error) });
          return;
        }
        // A transport failure keeps the edit and the operation id for the retry; any other answer is definitive.
        if (error.kind !== 'offline' && error.kind !== 'unconfirmed') operation = null;
        set({ saving: false });
        set({ message: (await loadSync()).saveMessage(error) });
      } finally {
        set({ saving: false });
      }
    },
  };
}
