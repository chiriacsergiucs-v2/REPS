import { describe, expect, it } from 'vitest';
import { exportLayout, importLayout, MAX_IMPORT_BYTES } from '@reps/shared/dashboard-file';
import type { DashboardLayout, WidgetRegistry } from '@reps/shared/dashboard';

const base = { surface: 'client_home', feature: 'F-098', removable: true, singleton: true, inDefault: true } as const;
const registry: WidgetRegistry = [
  { ...base, type: 'food', sizes: ['M', 'L'] },
  {
    ...base,
    type: 'pinned',
    sizes: ['M'],
    configKeys: ['relationshipId'],
    pinned: { configKey: 'relationshipId', category: null },
  },
];
const layout: DashboardLayout = {
  version: 1,
  surface: 'client_home',
  widgets: [
    { id: 'a', type: 'food', size: 'L', config: {} },
    { id: 'b', type: 'pinned', size: 'M', config: { relationshipId: '11111111-1111-4111-8111-111111111111' } as never },
  ],
};
const id = (type: string) => `new-${type}`;

describe('dashboard layout file', () => {
  it('round-trips the widgets and never writes a connection', () => {
    const { text, omitted } = exportLayout(layout, registry);
    expect(omitted).toEqual(['pinned']);
    expect(text).not.toContain('11111111');
    const read = importLayout(text, 'client_home', registry, id);
    expect(read.ok && read.value.widgets).toEqual([{ id: 'new-food', type: 'food', size: 'L', config: {} }]);
  });

  it.each([
    ['not json', 'nope', 'not_a_layout'],
    ['another format', '{"format":"x","version":1,"widgets":[]}', 'not_a_layout'],
    [
      'the other surface',
      '{"format":"reps.dashboard-layout","version":1,"surface":"trainer_home","widgets":[]}',
      'wrong_surface_file',
    ],
    ['too large', ' '.repeat(MAX_IMPORT_BYTES + 1), 'too_large'],
    [
      'an unknown type',
      '{"format":"reps.dashboard-layout","version":1,"surface":"client_home","widgets":[{"type":"z","size":"M","config":{}}]}',
      'refused',
    ],
    [
      'a forged connection',
      '{"format":"reps.dashboard-layout","version":1,"surface":"client_home","widgets":[{"type":"pinned","size":"M","config":{"relationshipId":"11111111-1111-4111-8111-111111111111"}}]}',
      'refused',
    ],
  ])('refuses %s', (_name, text, kind) => {
    const read = importLayout(text, 'client_home', registry, id);
    expect(!read.ok && read.error.kind).toBe(kind);
  });
});
