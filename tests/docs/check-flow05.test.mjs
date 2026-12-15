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

  test('an owner approval with a date counts as approved and prints its date in the register (D-502)', () => {
    const copy = copyKeys({
      screens: '`k:a.one` "Unu" (one) [A:2026-12-15] `k:a.two` "Doi" (two) [A] `k:a.three` "Trei" (three) [P]',
      navigation: '',
    });
    expect([copy.approved, copy.proposed, copy.baseline]).toEqual([2, 1, 0]);
    const block = registerBlock(copy);
    expect(block).toContain('| `a.one` | Unu | one | approved (owner, 2026-12-15) |');
    expect(block).toContain('| `a.two` | Doi | two | approved (owner, 2026-12-14) |');
    expect(copyKeys({ screens: '`k:a.bad` "Rău" (bad) [A:x]', navigation: '' }).map.size).toBe(0);
  });

  test('the contrast ratios are recomputed from the hex values and match the table', () => {
    expect(ratio('#000000', '#FFFFFF')).toBeCloseTo(21, 5);
    const result = contrast(files.designSystem);
    expect(result).toMatchObject({ fail: 0, mismatches: [] });
    expect(result.rows).toBeGreaterThan(40);
  });
});
