// The Expo app's dashboard host state (F-098, ADR-033, Task 759): a thin React reading of the one dashboard controller of
// `@reps/domain-identity` (Task 791), shared with the web's `apps/web/src/app/dashboard/useDashboard.ts`. Only the
// platform differs: the device store and operation ids of `src/platform`, and the reading code imported statically, not loaded on
// demand.
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { defaultLayout } from '@reps/shared/dashboard-core';
import type { ConnectionGrants, DashboardLayout, Surface, WidgetRegistry } from '@reps/shared/dashboard';
import type { AccountId } from '@reps/shared/ids';
import {
  createDashboardController,
  type DashboardContext,
  type DashboardPlatform,
  type IdentityData,
} from '@reps/domain-identity';
import { layoutStore } from '../../platform/layouts.ts';
import { newOperationId } from '../../platform/commands.ts';
import * as sync from '@reps/app-core/dashboard-sync';
import { useRefocus } from '../use-refocus.ts';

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
  /** Trainer home: the account's connections, read before a stored layout is shown (AC-F098-12); null when unreadable. */
  connections?: () => Promise<readonly ConnectionGrants[] | null>;
};

export type Dashboard = {
  layout: DashboardLayout;
  editing: boolean;
  /** The edit mode holds changes that Cancel would drop. */
  dirty: boolean;
  saving: boolean;
  /** A status line: the dropped widgets, the conflict, or why a save did not go through. */
  message: string | null;
  edit(): void;
  change(next: DashboardLayout): void;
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
  newOperationId,
  loadSync: () => Promise.resolve(sync),
};

export function useDashboard(input: DashboardInput): Dashboard {
  const { surface, accountId, identity, registry, known, enabled, titleOf, connections, defaults } = input;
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
  useEffect(() => controller.load(context), [controller, context]);

  // A layout saved elsewhere shows when the screen comes back; never while the person edits.
  useRefocus(() => {
    if (state.draft === null && !state.saving) controller.load(context);
  });

  return {
    layout: state.draft ?? state.shown,
    editing: state.draft !== null,
    dirty: state.draft !== null && JSON.stringify(state.draft) !== JSON.stringify(state.shown),
    saving: state.saving,
    message: state.message,
    edit: () => controller.edit(),
    change: (next) => controller.change(next, null),
    reset: () => controller.reset(fallback),
    cancel: () => controller.cancel(),
    canUndo: state.canUndo,
    canRedo: state.canRedo,
    undo: () => controller.undo(),
    redo: () => controller.redo(),
    done: () => controller.done(context),
  };
}
