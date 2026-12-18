// The dashboard host's model work that first paint does not need (F-098, ADR-033, Task 758): reading a stored record
// (reconcile, then check) and wording a save's answer. Loaded on demand by useDashboard so it stays out of the start
// bundle (D-481); first paint shows the default layout, which needs none of this.
import { t } from '@reps/i18n';
import {
  reconcileLayout,
  validateLayout,
  type DashboardLayout,
  type DroppedWidget,
  type WidgetRegistry,
} from '@reps/shared/dashboard';
import type { DashboardLayoutRecord } from '../../domains/identity/index.ts';

export type ReadContext = {
  registry: WidgetRegistry;
  known: WidgetRegistry;
  enabled: ReadonlySet<string>;
  fallback: DashboardLayout;
  titleOf: (type: string) => string;
};

function droppedText(dropped: readonly DroppedWidget[], titleOf: (type: string) => string): string | null {
  if (dropped.length === 0) return null;
  const widgets = dropped.map((d) => titleOf(d.widget.type)).join(', ');
  return t(dropped.length === 1 ? 'dashboard.droppedOne' : 'dashboard.dropped', { widgets });
}

/** A stored record as the user sees it: reconciled, then checked; a layout this build cannot show is the default. */
export function readRecord(
  record: DashboardLayoutRecord,
  ctx: ReadContext,
): { layout: DashboardLayout; message: string | null } {
  const kept = reconcileLayout(record.layout, ctx.known, ctx.enabled, []);
  const valid = validateLayout(kept.layout, ctx.registry);
  return { layout: valid.ok ? valid.value : ctx.fallback, message: droppedText(kept.dropped, ctx.titleOf) };
}
