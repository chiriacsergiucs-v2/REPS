// The wording and rules of the layout tools (F-098, ADR-054) that the web and the Expo app share: error texts, the name
// of a copy, and the check a saved or imported layout passes before it becomes the draft being edited.
import { tWidgets } from '@reps/i18n/widgets';
import {
  reconcileLayout,
  validateLayout,
  type ConnectionGrants,
  type DashboardLayout,
  type WidgetRegistry,
} from '@reps/shared/dashboard';
import type { ImportError } from '@reps/shared/dashboard-file';

export const MAX_LAYOUT_NAME = 40;

export function namedErrorText(error: { kind: string; code?: string }): string {
  if (error.kind === 'offline') return tWidgets('dashboard.layouts.error.offline');
  if (error.kind === 'stale_revision' || error.kind === 'not_found') return tWidgets('dashboard.layouts.error.stale');
  if (error.code === 'required') return tWidgets('dashboard.layouts.error.required');
  if (error.code === 'too_long') return tWidgets('dashboard.layouts.error.tooLong');
  if (error.code === 'duplicate') return tWidgets('dashboard.layouts.error.duplicate');
  if (error.code === 'too_many') return tWidgets('dashboard.layouts.error.tooMany');
  return tWidgets('dashboard.layouts.error.other');
}

export function importErrorText(error: ImportError): string {
  if (error.kind === 'too_large') return tWidgets('dashboard.file.tooLarge');
  if (error.kind === 'not_a_layout') return tWidgets('dashboard.file.notALayout');
  if (error.kind === 'wrong_surface_file') return tWidgets('dashboard.file.wrongSurface');
  return tWidgets('dashboard.file.refused');
}

/** "Name (copie)", then "Name (copie) 2": free among `taken` and within the name limit. */
export function copyName(name: string, taken: readonly string[]): string {
  const used = new Set(taken.map((n) => n.toLocaleLowerCase('ro')));
  for (let n = 1; ; n += 1) {
    const number = n === 1 ? '' : ` ${n}`;
    const room = MAX_LAYOUT_NAME - tWidgets('dashboard.layouts.copy', { name: '' }).length - number.length;
    const candidate = `${tWidgets('dashboard.layouts.copy', { name: name.slice(0, room).trim() })}${number}`;
    if (!used.has(candidate.toLocaleLowerCase('ro'))) return candidate;
  }
}

/**
 * A saved layout as this account can show it now: widgets it can no longer show are dropped and named (AC-F098-05,
 * AC-F098-12), then BR-050 is checked. Null when it cannot be used here.
 */
export function prepareLayout(
  layout: DashboardLayout,
  offer: {
    registry: WidgetRegistry;
    enabled: ReadonlySet<string>;
    connections: readonly ConnectionGrants[] | null;
    titleOf: (type: string) => string;
  },
): { layout: DashboardLayout; message: string | null } | null {
  if (offer.connections === null) return null;
  const read = reconcileLayout(layout, offer.registry, offer.enabled, offer.connections);
  if (!validateLayout(read.layout, offer.registry).ok) return null;
  if (read.dropped.length === 0) return { layout: read.layout, message: null };
  const widgets = read.dropped.map((d) => offer.titleOf(d.widget.type)).join(', ');
  const key = read.dropped.length === 1 ? 'dashboard.droppedOne' : 'dashboard.dropped';
  return { layout: read.layout, message: tWidgets(key, { widgets }) };
}
