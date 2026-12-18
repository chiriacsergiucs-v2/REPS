// The dashboard layout model (F-098 Customizable home dashboard, ADR-033, contract C-PL-06, BR-050; Task 755). Pure and
// platform-neutral: no React, no I/O, no clock, no randomness. The registry (each app's widget definitions) is passed in
// as data, so this module imports no domain and no app. The server (C-ID-14, Task 756) applies the same rules.
import type { Invalid, NotFound } from './errors.ts';
import { err, ok, type Result } from './result.ts';

export type Surface = 'client_home' | 'trainer_home';
export type WidgetSize = 'S' | 'M' | 'L';

/** Config holds ids only (an exercise id or a relationship id), never a name or journal content (BR-050). */
export type WidgetConfig = Readonly<Record<string, string>>;

export type WidgetPlacement = {
  readonly id: string;
  readonly type: string;
  readonly size: WidgetSize;
  readonly config: WidgetConfig;
};

export type DashboardLayout = {
  readonly version: 1;
  readonly surface: Surface;
  readonly widgets: readonly WidgetPlacement[];
};

/** A journal category a pinned-client widget reads (C-CO-07 `Connection.grants`); null when it needs the relationship only. */
export type PinnedCategory = 'workouts' | 'nutrition';

/** The data half of a registry entry; each app adds its own render (ADR-033 decision 1). */
export type WidgetSpec = {
  /** Stable id, never reused. */
  readonly type: string;
  readonly surface: Surface;
  /** The feature that offers it, for example 'F-091'. */
  readonly feature: string;
  /** Allowed sizes, at least one; the first is the default. */
  readonly sizes: readonly [WidgetSize, ...WidgetSize[]];
  /** False for a fixed widget (start workout, trainer note link): it can be neither removed nor left out. */
  readonly removable: boolean;
  /** At most one instance per layout. */
  readonly singleton: boolean;
  /** In the default layout, in registry order. */
  readonly inDefault: boolean;
  /** The config keys the widget needs; each value is a UUID. Absent: the config is empty. */
  readonly configKeys?: readonly string[];
  /** A pinned-client widget: the config key that holds the relationship id and the category it reads. */
  readonly pinned?: { readonly configKey: string; readonly category: PinnedCategory | null };
};

/** The widgets one build offers on its surfaces, in default order. The host passes only enabled features' entries. */
export type WidgetRegistry = readonly WidgetSpec[];

/** Question 767. */
export const MAX_WIDGETS = 24;
/** Question 767: 8 KB, measured as the UTF-8 bytes of the compact JSON (`JSON.stringify`); the server measures the same. */
export const MAX_LAYOUT_BYTES = 8192;

/** BR-050: one typed error, never a repaired or cut layout (QG-15). */
export type LayoutError =
  | { kind: 'unknown_type'; widgetId: string; type: string }
  | { kind: 'wrong_surface'; widgetId: string; type: string }
  | { kind: 'size_not_allowed'; widgetId: string; size: WidgetSize }
  | { kind: 'duplicate_singleton'; type: string }
  | { kind: 'fixed_removed'; type: string }
  | { kind: 'config_invalid'; widgetId: string; key: string }
  | { kind: 'too_many_widgets'; count: number; max: number }
  | { kind: 'layout_too_large'; bytes: number; max: number };

/** The edit operations name a widget or a position that must exist; neither is clamped. */
export type EditError = LayoutError | NotFound | Invalid<'toIndex' | 'widgetId'>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const WIDGET_ID = /^[A-Za-z0-9_-]{1,64}$/;
const SIZES: readonly WidgetSize[] = ['S', 'M', 'L'];

/** UTF-8 byte length without TextEncoder, so the model runs the same in every runtime. */
export function utf8Bytes(text: string): number {
  let bytes = 0;
  for (const char of text) {
    const code = char.codePointAt(0) ?? 0;
    bytes += code < 0x80 ? 1 : code < 0x800 ? 2 : code < 0x10000 ? 3 : 4;
  }
  return bytes;
}

/** The serialized size the limit applies to. */
export function layoutBytes(layout: DashboardLayout): number {
  return utf8Bytes(JSON.stringify(layout));
}

function specOf(registry: WidgetRegistry, type: string): WidgetSpec | undefined {
  return registry.find((spec) => spec.type === type);
}

function configError(widget: WidgetPlacement, spec: WidgetSpec): LayoutError | null {
  const keys = spec.configKeys ?? [];
  for (const key of keys) {
    const value = widget.config[key];
    if (typeof value !== 'string' || !UUID.test(value)) return { kind: 'config_invalid', widgetId: widget.id, key };
  }
  for (const key of Object.keys(widget.config)) {
    if (!keys.includes(key)) return { kind: 'config_invalid', widgetId: widget.id, key };
  }
  return null;
}

/**
 * BR-050 over a well-formed layout: the first broken rule as a typed error, else the layout unchanged. `registry` is the
 * surface's offer (enabled features only), so a fixed widget it lists must be present.
 */
export function validateLayout(
  layout: DashboardLayout,
  registry: WidgetRegistry,
): Result<DashboardLayout, LayoutError> {
  const count = layout.widgets.length;
  if (count > MAX_WIDGETS) return err({ kind: 'too_many_widgets', count, max: MAX_WIDGETS });
  const bytes = layoutBytes(layout);
  if (bytes > MAX_LAYOUT_BYTES) return err({ kind: 'layout_too_large', bytes, max: MAX_LAYOUT_BYTES });
  const seen = new Set<string>();
  for (const widget of layout.widgets) {
    const spec = specOf(registry, widget.type);
    if (!spec) return err({ kind: 'unknown_type', widgetId: widget.id, type: widget.type });
    if (spec.surface !== layout.surface) return err({ kind: 'wrong_surface', widgetId: widget.id, type: widget.type });
    if (!spec.sizes.includes(widget.size))
      return err({ kind: 'size_not_allowed', widgetId: widget.id, size: widget.size });
    const config = configError(widget, spec);
    if (config) return err(config);
    if (spec.singleton && seen.has(spec.type)) return err({ kind: 'duplicate_singleton', type: spec.type });
    seen.add(spec.type);
  }
  for (const spec of registry) {
    if (spec.surface === layout.surface && !spec.removable && !seen.has(spec.type)) {
      return err({ kind: 'fixed_removed', type: spec.type });
    }
  }
  return ok(layout);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Reads a layout from storage or the server (the device cache, C-ID-13) into its type, or names the first malformed
 * field. It checks shape only; `validateLayout` checks the rules.
 */
export function parseLayout(raw: unknown): Result<DashboardLayout, Invalid<'layout'>> {
  const bad = (code: string) => err({ kind: 'invalid' as const, field: 'layout' as const, code });
  if (!isRecord(raw)) return bad('not_an_object');
  if (raw.version !== 1) return bad('version');
  if (raw.surface !== 'client_home' && raw.surface !== 'trainer_home') return bad('surface');
  if (!Array.isArray(raw.widgets)) return bad('widgets');
  const ids = new Set<string>();
  const widgets: WidgetPlacement[] = [];
  for (const item of raw.widgets as unknown[]) {
    if (!isRecord(item)) return bad('widget');
    const { id, type, size, config } = item;
    if (typeof id !== 'string' || !WIDGET_ID.test(id)) return bad('widget_id');
    if (ids.has(id)) return bad('duplicate_id');
    ids.add(id);
    if (typeof type !== 'string' || type.length === 0 || type.length > 64) return bad('widget_type');
    if (typeof size !== 'string' || !SIZES.includes(size as WidgetSize)) return bad('widget_size');
    if (!isRecord(config)) return bad('widget_config');
    const entries = Object.entries(config);
    if (entries.some(([, value]) => typeof value !== 'string')) return bad('widget_config');
    widgets.push({ id, type, size: size as WidgetSize, config: Object.fromEntries(entries) as WidgetConfig });
  }
  return ok({ version: 1, surface: raw.surface, widgets });
}

/** The surface's default: its `inDefault` entries in registry order, each at its first size, id = type. */
export function defaultLayout(surface: Surface, registry: WidgetRegistry): DashboardLayout {
  const widgets = registry
    .filter((spec) => spec.surface === surface && spec.inDefault)
    .map((spec) => ({ id: spec.type, type: spec.type, size: spec.sizes[0], config: {} }));
  return { version: 1, surface, widgets };
}

function indexOf(layout: DashboardLayout, widgetId: string): number {
  return layout.widgets.findIndex((widget) => widget.id === widgetId);
}

const NOT_FOUND: NotFound = { kind: 'not_found' };

/** Moves a widget to `toIndex` (0-based); a position outside the list is an error, not clamped. */
export function moveWidget(
  layout: DashboardLayout,
  widgetId: string,
  toIndex: number,
): Result<DashboardLayout, EditError> {
  const from = indexOf(layout, widgetId);
  if (from < 0) return err(NOT_FOUND);
  if (!Number.isInteger(toIndex) || toIndex < 0 || toIndex >= layout.widgets.length) {
    return err({ kind: 'invalid', field: 'toIndex', code: 'out_of_range' });
  }
  const widgets = layout.widgets.slice();
  const [moved] = widgets.splice(from, 1);
  widgets.splice(toIndex, 0, moved as WidgetPlacement);
  return ok({ ...layout, widgets });
}

/** Sets a widget's size; a size its type does not allow is `size_not_allowed`. */
export function resizeWidget(
  layout: DashboardLayout,
  registry: WidgetRegistry,
  widgetId: string,
  size: WidgetSize,
): Result<DashboardLayout, EditError> {
  const at = indexOf(layout, widgetId);
  if (at < 0) return err(NOT_FOUND);
  const widgets = layout.widgets.slice();
  widgets[at] = { ...(widgets[at] as WidgetPlacement), size };
  return validateLayout({ ...layout, widgets }, registry);
}

/** Appends a widget of `type` at its default size; the caller supplies a fresh `widgetId` (the model has no randomness). */
export function addWidget(
  layout: DashboardLayout,
  registry: WidgetRegistry,
  type: string,
  widgetId: string,
  config: WidgetConfig = {},
): Result<DashboardLayout, EditError> {
  const spec = specOf(registry, type);
  if (!spec) return err({ kind: 'unknown_type', widgetId, type });
  if (!WIDGET_ID.test(widgetId)) return err({ kind: 'invalid', field: 'widgetId', code: 'format' });
  if (indexOf(layout, widgetId) >= 0) return err({ kind: 'invalid', field: 'widgetId', code: 'duplicate' });
  const widget: WidgetPlacement = { id: widgetId, type, size: spec.sizes[0], config };
  return validateLayout({ ...layout, widgets: [...layout.widgets, widget] }, registry);
}

/** Removes a widget; a fixed one is `fixed_removed`. */
export function removeWidget(
  layout: DashboardLayout,
  registry: WidgetRegistry,
  widgetId: string,
): Result<DashboardLayout, EditError> {
  const at = indexOf(layout, widgetId);
  if (at < 0) return err(NOT_FOUND);
  const widget = layout.widgets[at] as WidgetPlacement;
  const spec = specOf(registry, widget.type);
  if (spec && !spec.removable) return err({ kind: 'fixed_removed', type: widget.type });
  return ok({ ...layout, widgets: layout.widgets.filter((_, i) => i !== at) });
}

/** The account's connections as C-CO-07 returns them; only the fields reconcile reads. */
export type ConnectionGrants = {
  readonly relationshipId: string;
  readonly myPosition: 'client' | 'trainer';
  readonly grants: Readonly<Record<PinnedCategory, { readonly state: 'shared' | 'not_shared' }>>;
};

export type DropReason = 'unknown_type' | 'feature_disabled' | 'pinned_gone';
export type DroppedWidget = { readonly widget: WidgetPlacement; readonly reason: DropReason };

/**
 * On read, drops the widgets the account can no longer show and reports each (AC-F098-05, AC-F098-12): a type the
 * registry no longer offers, a feature not in `enabled`, and a pinned-client widget whose relationship is not among the
 * account's trainer connections or whose category is not shared there. It runs before any client read, because an
 * empty read cannot tell a revoked grant from an empty day. It is not a save.
 */
export function reconcileLayout(
  layout: DashboardLayout,
  registry: WidgetRegistry,
  enabled: ReadonlySet<string>,
  connections: readonly ConnectionGrants[],
): { layout: DashboardLayout; dropped: DroppedWidget[] } {
  const dropped: DroppedWidget[] = [];
  const widgets = layout.widgets.filter((widget) => {
    const reason = dropReason(widget, specOf(registry, widget.type), enabled, connections);
    if (reason) dropped.push({ widget, reason });
    return reason === null;
  });
  return { layout: { ...layout, widgets }, dropped };
}

function dropReason(
  widget: WidgetPlacement,
  spec: WidgetSpec | undefined,
  enabled: ReadonlySet<string>,
  connections: readonly ConnectionGrants[],
): DropReason | null {
  if (!spec) return 'unknown_type';
  if (!enabled.has(spec.feature)) return 'feature_disabled';
  if (spec.pinned) {
    const relationshipId = widget.config[spec.pinned.configKey];
    const connection = connections.find((c) => c.relationshipId === relationshipId && c.myPosition === 'trainer');
    if (!connection) return 'pinned_gone';
    const category = spec.pinned.category;
    if (category && connection.grants[category].state !== 'shared') return 'pinned_gone';
  }
  return null;
}

/** A widget's cell on the 2-column phone grid; rows and columns count from 0. */
export type GridCell = {
  readonly id: string;
  readonly row: number;
  readonly column: 0 | 1;
  readonly rowSpan: 1 | 2;
  readonly columnSpan: 1 | 2;
};

/**
 * The 2-column phone flow (Question 768), in list order: S takes one column and one row, M both columns and one row, L
 * both columns and two rows. Two consecutive S widgets share a row; an S followed by an M or L leaves the other half of
 * its row empty. Nothing is reordered to fill a gap.
 */
export function flowLayout(layout: DashboardLayout): GridCell[] {
  const cells: GridCell[] = [];
  let row = 0;
  let column: 0 | 1 = 0;
  for (const widget of layout.widgets) {
    if (widget.size === 'S') {
      cells.push({ id: widget.id, row, column, rowSpan: 1, columnSpan: 1 });
      if (column === 0) column = 1;
      else {
        column = 0;
        row += 1;
      }
      continue;
    }
    if (column === 1) {
      column = 0;
      row += 1;
    }
    const rowSpan = widget.size === 'L' ? 2 : 1;
    cells.push({ id: widget.id, row, column: 0, rowSpan, columnSpan: 2 });
    row += rowSpan;
  }
  return cells;
}
