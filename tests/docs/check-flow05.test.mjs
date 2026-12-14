// G-002: the FLOW 05 validators (screens, UIAC, components, routes, acceptance, copy register, contrast) run on the
// real files and reject corrupted copies of them.
import { describe, expect, test } from 'vitest';
import { analyze, contrast, copyKeys, load, ratio, registerBlock, selfTest } from '../../scripts/check-flow05.mjs';

const files = load();

describe('G-002 FLOW 05 validators', () => {
  test('every check passes on the real FLOW 05 files and the negative self-test catches each seeded defect', () => {
    const rows = analyze(files);
    expect(rows.filter(([status]) => status === 'FAIL')).toEqual([]);
    expect(rows.length).toBeGreaterThanOrEqual(19);
    expect(selfTest(files)).toEqual([]);
  });

  test('the copy register is generated from the screens and navigation: every key defined once, none undefined', () => {
    const copy = copyKeys(files);
    expect(copy.conflicts).toEqual([]);
    expect(copy.undefinedKeys).toEqual([]);
    expect(copy.map.size).toBeGreaterThan(400);
    expect(registerBlock(copy)).toContain(`Total: ${copy.map.size} keys`);
  });

  test('the contrast ratios are recomputed from the hex values and match the table', () => {
    expect(ratio('#000000', '#FFFFFF')).toBeCloseTo(21, 5);
    const result = contrast(files.designSystem);
    expect(result).toMatchObject({ fail: 0, mismatches: [] });
    expect(result.rows).toBeGreaterThan(40);
  });
});
