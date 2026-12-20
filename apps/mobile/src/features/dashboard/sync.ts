// The Expo app's copy of `apps/web/src/app/dashboard/dashboard-sync.ts` (F-098, Task 759): reading a stored layout with
// reconcile and wording a save's answer, over the same shared model.
// The dashboard host's model work that first paint does not need (F-098, ADR-033, Task 758): reading a stored record
// (reconcile, then check) and wording a save's answer. Loaded on demand by useDashboard so it stays out of the start
// bundle (D-481); first paint shows the default layout, which needs none of this.
import { t } from '@reps/i18n';
import { tWidgets } from '@reps/i18n/widgets';
import {
  reconcileLayout,
  validateLayout,
  type DashboardLayout,
  type ConnectionGrants,
  type DroppedWidget,
  type WidgetRegistry,
} from '@reps/shared/dashboard';
import type { DashboardLayoutRecord } from '@reps/domain-identity';

export type ReadContext = {
  registry: WidgetRegistry;
  known: WidgetRegistry;
  enabled: ReadonlySet<string>;
  fallback: DashboardLayout;
  titleOf: (type: string) => string;
  /** The account's connections for pinned-client widgets (AC-F098-12). */
  connections?: readonly ConnectionGrants[];
};

function droppedText(dropped: readonly DroppedWidget[], titleOf: (type: string) => string): string | null {
  if (dropped.length === 0) return null;
  const widgets = dropped.map((d) => titleOf(d.widget.type)).join(', ');
  return tWidgets(dropped.length === 1 ? 'dashboard.droppedOne' : 'dashboard.dropped', { widgets });
}

/** A stored record as the user sees it: reconciled, then checked; a layout this build cannot show is the default. */
export function readRecord(
  record: DashboardLayoutRecord,
  ctx: ReadContext,
): { layout: DashboardLayout; message: string | null } {
  const kept = reconcileLayout(record.layout, ctx.known, ctx.enabled, ctx.connections ?? []);
  const valid = validateLayout(kept.layout, ctx.registry);
  const gone = kept.dropped.some((d) => d.reason === 'pinned_gone');
  const text = droppedText(
    kept.dropped.filter((d) => d.reason !== 'pinned_gone'),
    ctx.titleOf,
  );
  const message = [text, gone ? tWidgets('trainerHome.pinnedGone') : null].filter(Boolean).join(' ') || null;
  return { layout: valid.ok ? valid.value : ctx.fallback, message };
}

/** What a refused or failed save says (kept here, off the start bundle, D-481). */
export function saveMessage(error: { kind: string; code?: string }): string {
  if (error.kind === 'stale_revision') return tWidgets('dashboard.conflict');
  if (error.kind === 'offline') return t('dashboard.offline');
  if (error.kind === 'invalid' && error.code === 'too_many_widgets') return tWidgets('dashboard.tooMany');
  return t('error.generic');
}
