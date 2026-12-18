// Dashboard layout model (F-098, ADR-033, C-PL-06, BR-050; Task 755; S1 unit). Each test name carries its T id
// (docs/flow-06/test-matrix.md, F-098 section).
import { describe, expect, test } from 'vitest';
import {
  addWidget,
  defaultLayout,
  flowLayout,
  layoutBytes,
  MAX_LAYOUT_BYTES,
  moveWidget,
  parseLayout,
  reconcileLayout,
  removeWidget,
  resizeWidget,
  utf8Bytes,
  validateLayout,
  type ConnectionGrants,
  type DashboardLayout,
  type WidgetPlacement,
  type WidgetRegistry,
} from '../../packages/shared/src/dashboard.ts';

const REL = '11111111-2222-4333-8444-555555555555';
const OTHER_REL = '99999999-2222-4333-8444-555555555555';

const registry: WidgetRegistry = [
  {
    type: 'workout_start',
    surface: 'client_home',
    feature: 'F-018',
    sizes: ['M'],
    removable: false,
    singleton: true,
    inDefault: true,
  },
  {
    type: 'food_day',
    surface: 'client_home',
    feature: 'F-017',
    sizes: ['M', 'L'],
    removable: true,
    singleton: true,
    inDefault: true,
  },
  {
    type: 'water',
    surface: 'client_home',
    feature: 'F-091',
    sizes: ['S', 'M'],
    removable: true,
    singleton: true,
    inDefault: false,
  },
  {
    type: 'one_rep_max',
    surface: 'client_home',
    feature: 'F-055',
    sizes: ['S', 'M'],
    removable: true,
    singleton: false,
    inDefault: false,
    configKeys: ['exerciseId'],
  },
  {
    type: 'my_clients',
    surface: 'trainer_home',
    feature: 'F-090',
    sizes: ['L', 'M'],
    removable: true,
    singleton: true,
    inDefault: true,
  },
  {
    type: 'client_last_session',
    surface: 'trainer_home',
    feature: 'F-090',
    sizes: ['M', 'S'],
    removable: true,
    singleton: false,
    inDefault: false,
    configKeys: ['relationshipId'],
    pinned: { configKey: 'relationshipId', category: 'workouts' },
  },
  {
    type: 'client_prep_note',
    surface: 'trainer_home',
    feature: 'F-068',
    sizes: ['M'],
    removable: true,
    singleton: false,
    inDefault: false,
    configKeys: ['relationshipId'],
    pinned: { configKey: 'relationshipId', category: null },
  },
];

const w = (
  id: string,
  type: string,
  size: WidgetPlacement['size'],
  config: WidgetPlacement['config'] = {},
): WidgetPlacement => ({
  id,
  type,
  size,
  config,
});
const client = (...widgets: WidgetPlacement[]): DashboardLayout => ({ version: 1, surface: 'client_home', widgets });
const trainer = (...widgets: WidgetPlacement[]): DashboardLayout => ({ version: 1, surface: 'trainer_home', widgets });
const base = client(w('a', 'workout_start', 'M'), w('b', 'food_day', 'M'));

describe('validateLayout (T-318)', () => {
  test('T-318: a valid layout is returned unchanged', () => {
    expect(validateLayout(base, registry)).toEqual({ ok: true, value: base });
  });

  test('T-318: each BR-050 kind is returned and the layout is never repaired', () => {
    const cases: [DashboardLayout, string][] = [
      [client(w('a', 'workout_start', 'M'), w('x', 'nope', 'S')), 'unknown_type'],
      [client(w('a', 'workout_start', 'M'), w('x', 'my_clients', 'L')), 'wrong_surface'],
      [client(w('a', 'workout_start', 'L')), 'size_not_allowed'],
      [client(w('a', 'workout_start', 'M'), w('b', 'water', 'S'), w('c', 'water', 'M')), 'duplicate_singleton'],
      [client(w('b', 'food_day', 'M')), 'fixed_removed'],
      [client(w('a', 'workout_start', 'M'), w('r', 'one_rep_max', 'S')), 'config_invalid'],
      [
        client(w('a', 'workout_start', 'M'), w('r', 'one_rep_max', 'S', { exerciseId: 'Genuflexiuni' })),
        'config_invalid',
      ],
      [client(w('a', 'workout_start', 'M', { name: 'Ana' })), 'config_invalid'],
    ];
    for (const [layout, kind] of cases) {
      const before = JSON.stringify(layout);
      const result = validateLayout(layout, registry);
      expect(result.ok ? null : result.error.kind).toBe(kind);
      expect(JSON.stringify(layout)).toBe(before);
    }
  });

  test('T-318: 24 widgets pass, 25 are too_many_widgets; nothing is cut', () => {
    const many = (n: number) =>
      client(
        w('a', 'workout_start', 'M'),
        ...Array.from({ length: n - 1 }, (_, i) => w(`r${i}`, 'one_rep_max', 'S', { exerciseId: REL })),
      );
    expect(validateLayout(many(24), registry).ok).toBe(true);
    expect(validateLayout(many(25), registry)).toEqual({
      ok: false,
      error: { kind: 'too_many_widgets', count: 25, max: 24 },
    });
  });

  test('T-318: over 8 KB serialized is layout_too_large, measured in UTF-8 bytes', () => {
    expect(utf8Bytes('aă€😀')).toBe(1 + 2 + 3 + 4);
    const big = client(w('a', 'workout_start', 'M'), w('b', 'food_day', 'M', { note: 'ș'.repeat(4100) }));
    const result = validateLayout(big, registry);
    expect(layoutBytes(big)).toBeGreaterThan(MAX_LAYOUT_BYTES);
    expect(result.ok ? null : result.error.kind).toBe('layout_too_large');
  });

  test('T-318: parseLayout reads a stored layout and names the first malformed field', () => {
    expect(parseLayout(JSON.parse(JSON.stringify(base)))).toEqual({ ok: true, value: base });
    const code = (raw: unknown) => {
      const r = parseLayout(raw);
      return r.ok ? null : r.error.code;
    };
    expect(code(null)).toBe('not_an_object');
    expect(code({ ...base, version: 2 })).toBe('version');
    expect(code({ ...base, surface: 'other' })).toBe('surface');
    expect(code({ ...base, widgets: [w('a', 'x', 'S'), w('a', 'y', 'S')] })).toBe('duplicate_id');
    expect(code({ ...base, widgets: [{ ...w('a', 'x', 'S'), size: 'XL' }] })).toBe('widget_size');
    expect(code({ ...base, widgets: [{ ...w('a', 'x', 'S'), config: { k: 3 } }] })).toBe('widget_config');
  });
});

describe('edit, default, reconcile and flow (T-319)', () => {
  test('T-319: moveWidget moves to a position and refuses an unknown id or a position outside the list', () => {
    const three = client(w('a', 'workout_start', 'M'), w('b', 'food_day', 'M'), w('c', 'water', 'S'));
    const moved = moveWidget(three, 'c', 0);
    expect(moved.ok && moved.value.widgets.map((x) => x.id)).toEqual(['c', 'a', 'b']);
    expect(moveWidget(three, 'zz', 0)).toEqual({ ok: false, error: { kind: 'not_found' } });
    expect(moveWidget(three, 'a', 3)).toEqual({
      ok: false,
      error: { kind: 'invalid', field: 'toIndex', code: 'out_of_range' },
    });
    expect(moveWidget(three, 'a', -1).ok).toBe(false);
  });

  test('T-319: resizeWidget allows only the sizes of the type', () => {
    const resized = resizeWidget(base, registry, 'b', 'L');
    expect(resized.ok && resized.value.widgets[1]?.size).toBe('L');
    const refused = resizeWidget(base, registry, 'b', 'S');
    expect(refused.ok ? null : refused.error.kind).toBe('size_not_allowed');
  });

  test('T-319: addWidget appends at the first size and keeps the BR-050 rules', () => {
    const added = addWidget(base, registry, 'water', 'w1');
    expect(added.ok && added.value.widgets.at(-1)).toEqual(w('w1', 'water', 'S'));
    const twice = added.ok ? addWidget(added.value, registry, 'water', 'w2') : added;
    expect(twice.ok ? null : twice.error.kind).toBe('duplicate_singleton');
    const wrong = addWidget(base, registry, 'my_clients', 'm1');
    expect(wrong.ok ? null : wrong.error.kind).toBe('wrong_surface');
    expect(addWidget(base, registry, 'water', 'a')).toEqual({
      ok: false,
      error: { kind: 'invalid', field: 'widgetId', code: 'duplicate' },
    });
  });

  test('T-319: removeWidget refuses a fixed widget', () => {
    const removed = removeWidget(base, registry, 'b');
    expect(removed.ok && removed.value.widgets.map((x) => x.id)).toEqual(['a']);
    expect(removeWidget(base, registry, 'a')).toEqual({
      ok: false,
      error: { kind: 'fixed_removed', type: 'workout_start' },
    });
  });

  test('T-319: defaultLayout lists the surface defaults in registry order at their first size', () => {
    expect(defaultLayout('client_home', registry)).toEqual(
      client(w('workout_start', 'workout_start', 'M'), w('food_day', 'food_day', 'M')),
    );
    expect(defaultLayout('trainer_home', registry)).toEqual(trainer(w('my_clients', 'my_clients', 'L')));
    expect(validateLayout(defaultLayout('client_home', registry), registry).ok).toBe(true);
  });

  test('T-319: reconcileLayout drops a disabled feature and an unknown type and reports each', () => {
    const stored = client(w('a', 'workout_start', 'M'), w('c', 'water', 'S'), w('x', 'retired', 'S'));
    const { layout, dropped } = reconcileLayout(stored, registry, new Set(['F-018', 'F-017']), []);
    expect(layout.widgets.map((x) => x.id)).toEqual(['a']);
    expect(dropped.map((d) => [d.widget.id, d.reason])).toEqual([
      ['c', 'feature_disabled'],
      ['x', 'unknown_type'],
    ]);
  });

  test('T-319: reconcileLayout drops a pinned-client widget whose relationship is gone or whose category is not shared', () => {
    const conn = (state: 'shared' | 'not_shared', position: 'client' | 'trainer' = 'trainer'): ConnectionGrants => ({
      relationshipId: REL,
      myPosition: position,
      grants: { workouts: { state }, nutrition: { state: 'shared' } },
    });
    const stored = trainer(
      w('m', 'my_clients', 'L'),
      w('p1', 'client_last_session', 'M', { relationshipId: REL }),
      w('p2', 'client_prep_note', 'M', { relationshipId: REL }),
      w('p3', 'client_last_session', 'M', { relationshipId: OTHER_REL }),
    );
    const enabled = new Set(['F-090', 'F-068']);
    const shared = reconcileLayout(stored, registry, enabled, [conn('shared')]);
    expect(shared.dropped.map((d) => [d.widget.id, d.reason])).toEqual([['p3', 'pinned_gone']]);
    const revoked = reconcileLayout(stored, registry, enabled, [conn('not_shared')]);
    expect(revoked.layout.widgets.map((x) => x.id)).toEqual(['m', 'p2']);
    const asClient = reconcileLayout(stored, registry, enabled, [conn('shared', 'client')]);
    expect(asClient.layout.widgets.map((x) => x.id)).toEqual(['m']);
  });

  test('T-319: the 2-column flow keeps list order and leaves a half row empty after an S before an M', () => {
    const layout = client(
      w('s1', 'water', 'S'),
      w('s2', 'water', 'S'),
      w('s3', 'water', 'S'),
      w('m1', 'food_day', 'M'),
      w('l1', 'food_day', 'L'),
      w('s4', 'water', 'S'),
    );
    expect(flowLayout(layout)).toEqual([
      { id: 's1', row: 0, column: 0, rowSpan: 1, columnSpan: 1 },
      { id: 's2', row: 0, column: 1, rowSpan: 1, columnSpan: 1 },
      { id: 's3', row: 1, column: 0, rowSpan: 1, columnSpan: 1 },
      { id: 'm1', row: 2, column: 0, rowSpan: 1, columnSpan: 2 },
      { id: 'l1', row: 3, column: 0, rowSpan: 2, columnSpan: 2 },
      { id: 's4', row: 5, column: 0, rowSpan: 1, columnSpan: 1 },
    ]);
  });
});
