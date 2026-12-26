// The dashboard host's state (F-098, ADR-033, Task 758; screens.md SCR-010 › Dashboard layout): a thin React reading of
// the one dashboard controller of `@reps/domain-identity` (Task 791), which holds the state and the save flow and is
// shared with the Expo app. This file hands in the web's same-device store, operation ids and the on-demand reading code.
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { layoutStore } from '@reps/device';
import { defaultLayout } from '@reps/shared/dashboard-core';
import type { ConnectionGrants, DashboardLayout, Surface, WidgetRegistry } from '@reps/shared/dashboard';
import type { AccountId, OperationId } from '@reps/shared/ids';
import {
  createDashboardController,
  type DashboardContext,
  type DashboardPlatform,
  type IdentityData,
} from '../../domains/identity/index.ts';

export type DashboardInput = {
  surface: Surface;
  accountId: AccountId;
  identity: IdentityData;
  /** The surface's offer in this build: enabled features only. */
  registry: WidgetRegistry;
  /** Every type the app knows, so a stored widget of a disabled feature is reported as such. */
  known: WidgetRegistry;
  enabled: ReadonlySet<string>;
  /** The surface's default layout; without it the registry's `inDefault` types. */
  defaults?: DashboardLayout;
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
  canUndo: boolean;
  canRedo: boolean;
  undo(): void;
  redo(): void;
  done(): Promise<void>;
};

const PLATFORM: DashboardPlatform = {
  layoutStore,
  newOperationId: () => crypto.randomUUID() as OperationId,
  /** Reading a stored record is not needed for first paint (the default layout is), so it loads on demand (D-481). */
  loadSync: () => import('./dashboard-sync.ts'),
};

export function useDashboard(input: DashboardInput): Dashboard {
  const {
    surface,
    accountId,
    identity,
    registry,
    known,
    enabled,
    titleOf,
    ready = true,
    connections,
    defaults,
  } = input;
  const fallback = useMemo(() => defaults ?? defaultLayout(surface, registry), [defaults, surface, registry]);
  const [controller] = useState(() => createDashboardController(PLATFORM, { accountId, fallback }));
  const state = useSyncExternalStore(controller.subscribe, controller.getSnapshot);
  const context = useMemo<DashboardContext>(
    () => ({
      surface,
      accountId,
      identity,
      registry,
      known,
      enabled,
      titleOf,
      fallback,
      ...(connections ? { connections } : {}),
    }),
    [surface, accountId, identity, registry, known, enabled, titleOf, fallback, connections],
  );

  // Read on mount and again when what is read or how it is shown changes; a read in flight is dropped on change.
  useEffect(() => (ready ? controller.load(context) : undefined), [controller, context, ready]);

  return {
    layout: state.draft ?? state.shown,
    editing: state.draft !== null,
    saving: state.saving,
    message: state.message,
    focus: state.focus,
    edit: () => controller.edit(),
    change: (next, focusId) => controller.change(next, focusId),
    reset: () => controller.reset(fallback),
    cancel: () => controller.cancel(),
    canUndo: state.canUndo,
    canRedo: state.canRedo,
    undo: () => controller.undo(),
    redo: () => controller.redo(),
    done: () => controller.done(context),
  };
}
