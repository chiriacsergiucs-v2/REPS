// The Expo app's dashboard host state: the same as the web's `apps/web/src/app/dashboard/useDashboard.ts` (F-098, ADR-033,
// Task 759), over the same model, commands and same-device store; only the imports differ (sync.ts is imported
// statically, not loaded on demand). The web file's comment follows.
// The dashboard host's state (F-098, ADR-033, Task 758; screens.md SCR-010 › Dashboard layout). It shows the device copy
// at once and the server copy when it arrives; the server wins (ADR-033 decision 6). Every change goes through the shared
// model (C-PL-06) and is saved by C-ID-14 with the base revision; a stale base loads the saved version with the conflict
// message (AC-F098-08). Reconcile drops what this build or account can no longer show and the user is told
// (AC-F098-05). One operation id per "Gata", reused on retry until a definitive answer (BR-019).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { layoutStore } from '../../platform/layouts.ts';
import { defaultLayout } from '@reps/shared/dashboard-core';
import type { ConnectionGrants, DashboardLayout, Surface, WidgetRegistry } from '@reps/shared/dashboard';
import type { AccountId, OperationId } from '@reps/shared/ids';
import type { DashboardLayoutRecord, IdentityData } from '@reps/domain-identity';
import { newOperationId } from '../../platform/commands.ts';
import { readRecord, saveMessage } from './sync.ts';

/** The device record: the last known layout of each surface of one account (it holds no journal content). */
type CachedLayouts = { accountId: AccountId; layouts: Partial<Record<Surface, DashboardLayoutRecord>> };

export type DashboardInput = {
  surface: Surface;
  accountId: AccountId;
  identity: IdentityData;
  /** The surface's offer in this build: enabled features only. */
  registry: WidgetRegistry;
  /** Every type the app knows, so a stored widget of a disabled feature is reported as such. */
  known: WidgetRegistry;
  enabled: ReadonlySet<string>;
  /** A widget's title for messages, whether or not its feature is in this build. */
  titleOf: (type: string) => string;
  /** False while the registry is still being completed (Task 763): the stored layout is not read yet, so no widget is dropped by mistake. */
  ready?: boolean;
  /** Trainer home: the account's connections, read before a stored layout is shown (AC-F098-12); null when unreadable. */
  connections?: () => Promise<readonly ConnectionGrants[] | null>;
};

export type Dashboard = {
  layout: DashboardLayout;
  editing: boolean;
  saving: boolean;
  /** A status line: the dropped widgets, the conflict, or why a save did not go through. */
  message: string | null;
  /** The widget whose toolbar takes focus after the last change (a new object per change). */
  focus: { widgetId: string } | null;
  edit(): void;
  change(next: DashboardLayout, focusId: string | null): void;
  reset(): void;
  cancel(): void;
  done(): Promise<void>;
};

export function useDashboard(input: DashboardInput): Dashboard {
  const { surface, accountId, identity, registry, known, enabled, titleOf, ready = true, connections } = input;
  const fallback = useMemo(() => defaultLayout(surface, registry), [surface, registry]);
  const [shown, setShown] = useState<DashboardLayout>(fallback);
  const [draft, setDraft] = useState<DashboardLayout | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [focus, setFocus] = useState<{ widgetId: string } | null>(null);
  const revision = useRef<number | null>(null);
  const operation = useRef<OperationId | null>(null);
  const cache = useRef<CachedLayouts>({ accountId, layouts: {} });

  /** A stored record as the user sees it: reconciled, then checked; a layout this build cannot show is the default. */
  const apply = useCallback(
    async (record: DashboardLayoutRecord) => {
      const grants = connections ? await connections() : [];
      // Connections unreadable: a pinned widget cannot be checked and a layout shown without it could be saved over the
      // stored one, so nothing is applied: the default stays, the revision stays unknown and a save answers with the
      // stored layout instead of overwriting it (AC-F098-08, AC-F098-12).
      if (grants === null) return;
      revision.current = record.revision;
      const read = readRecord(record, {
        registry,
        known,
        enabled,
        fallback,
        titleOf,
        connections: grants,
      });
      setShown(read.layout);
      setMessage(read.message);
    },
    [known, enabled, registry, fallback, titleOf, connections],
  );

  const remember = useCallback(
    (record: DashboardLayoutRecord) => {
      cache.current = { accountId, layouts: { ...cache.current.layouts, [surface]: record } };
      void layoutStore.put<CachedLayouts>(cache.current);
    },
    [accountId, surface],
  );

  useEffect(() => {
    if (!ready) return;
    let live = true;
    void (async () => {
      const local = await layoutStore.get<CachedLayouts>(accountId);
      if (!live) return;
      const cached = local.ok ? local.value : null;
      if (cached) cache.current = cached;
      const copy = cached?.layouts[surface];
      if (copy) await apply(copy);
      const server = await identity.getDashboardLayout({ surface });
      if (!live || !server.ok) return;
      if (server.value) {
        await apply(server.value);
        remember(server.value);
      }
    })().catch(() => {
      // The reading code did not load (a chunk not yet cached, offline): the default layout stays, nothing is lost.
    });
    return () => {
      live = false;
    };
  }, [accountId, surface, identity, apply, remember, ready]);

  const done = useCallback(async () => {
    if (!draft) return;
    const operationId = operation.current ?? newOperationId();
    operation.current = operationId;
    setSaving(true);
    const saved = await identity.setDashboardLayout(
      { surface, layout: draft, baseRevision: revision.current },
      { operationId, accountId },
    );
    setSaving(false);
    if (saved.ok) {
      operation.current = null;
      await apply(saved.value);
      remember(saved.value);
      setDraft(null);
      return;
    }
    const error = saved.error;
    if (error.kind === 'stale_revision') {
      operation.current = null;
      await apply(error.current);
      remember(error.current);
      setDraft(null);
      setMessage(saveMessage(error));
      return;
    }
    // A transport failure keeps the edit and the operation id for the retry; any other answer is definitive.
    if (error.kind !== 'offline' && error.kind !== 'unconfirmed') operation.current = null;
    setMessage(saveMessage(error));
  }, [draft, identity, surface, accountId, apply, remember]);

  return {
    layout: draft ?? shown,
    editing: draft !== null,
    saving,
    message,
    edit: () => {
      setMessage(null);
      setDraft(shown);
    },
    focus,
    change: (next, focusId) => {
      // A changed draft is a new save: an operation id kept after a transport failure belongs to the earlier draft.
      operation.current = null;
      setDraft(next);
      setFocus(focusId ? { widgetId: focusId } : null);
    },
    reset: () => {
      operation.current = null;
      setDraft(fallback);
    },
    cancel: () => {
      operation.current = null;
      setDraft(null);
    },
    done,
  };
}
