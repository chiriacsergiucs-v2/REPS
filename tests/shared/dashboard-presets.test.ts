// The three dashboard layouts (F-098, ADR-053): each names only widget types the app knows, at a size the type allows,
// and the layout the editor may save passes the model's validation.
import { describe, expect, test } from 'vitest';
import { WIDGET_SPECS } from '../../apps/web/src/app/dashboard/specs.ts';
import { MORE_SPECS } from '../../apps/web/src/app/dashboard/specs-more.ts';
import { validateLayout } from '@reps/shared/dashboard';
import { editablePreset, PRESET_IDS, PRESETS, presetLayout } from '@reps/shared/dashboard-presets';

const registry = [...WIDGET_SPECS, ...MORE_SPECS];

describe.each(PRESET_IDS)('%s', (id) => {
  test('every widget is known and allows its size', () => {
    for (const [type, size] of PRESETS[id]) {
      expect(registry.find((spec) => spec.type === type)?.sizes, type).toContain(size);
    }
    expect(presetLayout(id, registry).widgets).toHaveLength(PRESETS[id].length);
  });

  test('the editable layout is valid', () => {
    expect(validateLayout(editablePreset(id, registry), registry).ok).toBe(true);
  });
});

test('Daily is ordered as the Astăzi drawing (ADR-062)', () => {
  expect(PRESETS.daily.map(([type]) => type)).toEqual([
    'food_today',
    'add_food',
    'workout_start',
    'exercise_progress',
    'trainer_note',
    'goals_summary',
    'water_today',
  ]);
});
