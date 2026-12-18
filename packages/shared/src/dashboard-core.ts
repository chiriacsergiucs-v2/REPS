// The dashboard model's first-paint half (F-098, ADR-033, C-PL-06; Tasks 755, 758): the layout types, the default layout
// and the 2-column flow. Apart from dashboard.ts (which re-exports all of it) so a host renders a layout without bundling
// the rules: validate, parse, edits and reconcile load with the edit and sync code (start bundle budget, D-481). Pure
// and platform-neutral, like dashboard.ts.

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

/** The surface's default: its `inDefault` entries in registry order, each at its first size, id = type. */
export function defaultLayout(surface: Surface, registry: WidgetRegistry): DashboardLayout {
  const widgets = registry
    .filter((spec) => spec.surface === surface && spec.inDefault)
    .map((spec) => ({ id: spec.type, type: spec.type, size: spec.sizes[0], config: {} }));
  return { version: 1, surface, widgets };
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
