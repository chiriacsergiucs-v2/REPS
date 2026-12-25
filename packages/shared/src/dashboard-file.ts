// A layout as a file (F-098, ADR-054): export and import of one surface's widgets. Pure and platform-neutral. An
// imported text is untrusted: size first, then shape, then the same rules as a save (BR-050); nothing is repaired.
// A file holds widget types, sizes and the ids of the person's own picks; a pinned-client widget, whose config names a
// relationship, is never written and never read.
import {
  parseLayout,
  utf8Bytes,
  validateLayout,
  type DashboardLayout,
  type LayoutError,
  type Surface,
  type WidgetRegistry,
} from './dashboard.ts';
import { err, ok, type Result } from './result.ts';

const FORMAT = 'reps.dashboard-layout';
export const MAX_IMPORT_BYTES = 16_384;

export type ImportError =
  | { kind: 'too_large' }
  | { kind: 'not_a_layout' }
  | { kind: 'wrong_surface_file' }
  | { kind: 'refused'; error: LayoutError | null };

/** The file text of a layout and the types left out because they are tied to one connection. */
export function exportLayout(layout: DashboardLayout, registry: WidgetRegistry): { text: string; omitted: string[] } {
  const pinned = new Set(registry.filter((spec) => spec.pinned).map((spec) => spec.type));
  const kept = layout.widgets.filter((widget) => !pinned.has(widget.type));
  const file = {
    format: FORMAT,
    version: 1,
    surface: layout.surface,
    widgets: kept.map(({ type, size, config }) => ({ type, size, config })),
  };
  return {
    text: JSON.stringify(file, null, 2),
    omitted: layout.widgets.filter((widget) => pinned.has(widget.type)).map((widget) => widget.type),
  };
}

/** Reads a file's text into a layout of `surface` with fresh placement ids (`newId` is the caller's randomness). */
export function importLayout(
  text: string,
  surface: Surface,
  registry: WidgetRegistry,
  newId: (type: string, singleton: boolean) => string,
): Result<DashboardLayout, ImportError> {
  if (utf8Bytes(text) > MAX_IMPORT_BYTES) return err({ kind: 'too_large' });
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return err({ kind: 'not_a_layout' });
  }
  const file = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>;
  if (file.format !== FORMAT || file.version !== 1 || !Array.isArray(file.widgets))
    return err({ kind: 'not_a_layout' });
  if (file.surface !== surface) return err({ kind: 'wrong_surface_file' });
  const widgets = (file.widgets as unknown[]).map((item) => {
    const widget = (typeof item === 'object' && item !== null ? item : {}) as Record<string, unknown>;
    const type = typeof widget.type === 'string' ? widget.type : '';
    const spec = registry.find((s) => s.type === type);
    return { id: newId(type, spec?.singleton ?? false), type, size: widget.size, config: widget.config };
  });
  const parsed = parseLayout({ version: 1, surface, widgets });
  if (!parsed.ok) return err({ kind: 'refused', error: null });
  if (parsed.value.widgets.some((w) => registry.find((s) => s.type === w.type)?.pinned))
    return err({ kind: 'refused', error: null });
  const valid = validateLayout(parsed.value, registry);
  return valid.ok ? ok(valid.value) : err({ kind: 'refused', error: valid.error });
}
