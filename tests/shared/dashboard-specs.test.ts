// Task 759 and Task 763: the web and the Expo registries read the same lists (`packages/shared/src/dashboard-specs*.ts`),
// and `configureWidget` stores only the exerciseId of estimated_1rm. `dashboard-registry.test.ts` keeps the lists equal
// to the migrations.
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { MORE_SPECS as WEB_MORE } from '../../apps/web/src/app/dashboard/specs-more.ts';
import { TRAINER_SPECS as WEB_TRAINER } from '../../apps/web/src/app/dashboard/specs-trainer.ts';
import { WIDGET_SPECS as WEB_CLIENT } from '../../apps/web/src/app/dashboard/specs.ts';
import { configureWidget, type DashboardLayout, type WidgetRegistry } from '../../packages/shared/src/dashboard.ts';
import { WIDGET_SPECS } from '../../packages/shared/src/dashboard-specs.ts';
import { MORE_SPECS } from '../../packages/shared/src/dashboard-specs-more.ts';
import { TRAINER_SPECS } from '../../packages/shared/src/dashboard-specs-trainer.ts';

describe('Task 759 the web and the Expo registries read the same lists', () => {
  test('the web registries are the shared lists, not copies', () => {
    expect(WEB_CLIENT).toBe(WIDGET_SPECS);
    expect(WEB_MORE).toBe(MORE_SPECS);
    expect(WEB_TRAINER).toBe(TRAINER_SPECS);
  });

  test('the Expo registries are built from the same shared modules', () => {
    const source = readFileSync('apps/mobile/src/features/dashboard/registries.ts', 'utf8');
    expect(source).toContain("import { MORE_SPECS } from '@reps/shared/dashboard-specs-more';");
    expect(source).toContain("import { WIDGET_SPECS } from '@reps/shared/dashboard-specs';");
    expect(source).toContain("import { TRAINER_SPECS } from '@reps/shared/dashboard-specs-trainer';");
    expect(source).toContain('CLIENT_HOME_REGISTRY: WidgetRegistry = [...WIDGET_SPECS, ...MORE_SPECS]');
    expect(source).toContain('TRAINER_HOME_REGISTRY: WidgetRegistry = TRAINER_SPECS');
  });

  test('a type is listed once across the client and trainer lists, each on its own surface', () => {
    const all = [...WIDGET_SPECS, ...MORE_SPECS, ...TRAINER_SPECS];
    const types = all.map((spec) => spec.type);
    expect(new Set(types).size).toBe(types.length);
    expect([...WIDGET_SPECS, ...MORE_SPECS].every((spec) => spec.surface === 'client_home')).toBe(true);
    expect(TRAINER_SPECS.every((spec) => spec.surface === 'trainer_home')).toBe(true);
  });
});

describe('Task 763 configureWidget for estimated_1rm', () => {
  const registry: WidgetRegistry = [...WIDGET_SPECS, ...MORE_SPECS];
  const UUID = '11111111-2222-4333-8444-555555555555';
  const layout = (config: Record<string, unknown> = {}): DashboardLayout =>
    ({
      version: 1,
      surface: 'client_home',
      widgets: [
        { id: 'a', type: 'workout_start', size: 'M', config: {} },
        { id: 'b', type: 'food_today', size: 'M', config: {} },
        { id: 'r', type: 'estimated_1rm', size: 'S', config },
      ],
    }) as never;
  const kind = (result: ReturnType<typeof configureWidget>) => (result.ok ? null : result.error.kind);

  test('estimated_1rm asks for exactly the key exerciseId', () => {
    expect(MORE_SPECS.find((spec) => spec.type === 'estimated_1rm')?.configKeys).toEqual(['exerciseId']);
  });

  test('stores only { exerciseId } for a UUID', () => {
    const result = configureWidget(layout(), registry, 'r', { exerciseId: UUID });
    expect(result.ok && result.value.widgets.find((w) => w.id === 'r')?.config).toEqual({ exerciseId: UUID });
  });

  test('another key, an extra key or a non-UUID value is config_invalid', () => {
    expect(kind(configureWidget(layout(), registry, 'r', { name: UUID }))).toBe('config_invalid');
    expect(kind(configureWidget(layout(), registry, 'r', { exerciseId: UUID, name: 'x' }))).toBe('config_invalid');
    expect(kind(configureWidget(layout(), registry, 'r', { exerciseId: 'Genuflexiuni' }))).toBe('config_invalid');
    expect(kind(configureWidget(layout(), registry, 'r', { exerciseId: '' }))).toBe('config_invalid');
    expect(kind(configureWidget(layout(), registry, 'r', {}))).toBe('config_invalid');
  });

  test('an unknown widget id is not_found and the input layout is not changed', () => {
    const before = layout();
    const snapshot = JSON.stringify(before);
    expect(kind(configureWidget(before, registry, 'zzz', { exerciseId: UUID }))).toBe('not_found');
    configureWidget(before, registry, 'r', { exerciseId: UUID });
    expect(JSON.stringify(before)).toBe(snapshot);
  });
});
