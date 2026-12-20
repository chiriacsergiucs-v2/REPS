// Task 293 (PF-119, C-ST-42): filterByEquipment keeps the exercises whose needed tags are all at the place.
import { describe, expect, test } from 'vitest';
import { filterByEquipment } from '@reps/domain-strength/model';

type Ex = { name: string; equipmentNeeded?: string[] | null };
const ex = (name: string, equipmentNeeded?: string[] | null): Ex => ({
  name,
  ...(equipmentNeeded === undefined ? {} : { equipmentNeeded }),
});

describe('filterByEquipment', () => {
  test('keeps exercises whose tags are all at the place and drops the others', () => {
    const list = [ex('squat', ['barbell', 'rack']), ex('curl', ['dumbbell']), ex('bench', ['barbell', 'bench'])];
    expect(filterByEquipment(list, ['barbell', 'rack', 'dumbbell']).map((e) => e.name)).toEqual(['squat', 'curl']);
  });

  test('an exercise with absent, null or empty tags is kept', () => {
    const list = [ex('a'), ex('b', null), ex('c', []), ex('d', ['cable'])];
    expect(filterByEquipment(list, ['barbell']).map((e) => e.name)).toEqual(['a', 'b', 'c']);
  });

  test('keeps the input order', () => {
    const list = [ex('z', ['x']), ex('a'), ex('m', ['x', 'y'])];
    expect(filterByEquipment(list, ['y', 'x']).map((e) => e.name)).toEqual(['z', 'a', 'm']);
  });

  test('a place with no equipment keeps only untagged exercises', () => {
    const list = [ex('a'), ex('b', ['x']), ex('c', [])];
    expect(filterByEquipment(list, []).map((e) => e.name)).toEqual(['a', 'c']);
  });

  test('tags are compared exactly, and an empty list gives an empty list', () => {
    expect(filterByEquipment([ex('a', ['Barbell'])], ['barbell'])).toEqual([]);
    expect(filterByEquipment([], ['x'])).toEqual([]);
  });
});
