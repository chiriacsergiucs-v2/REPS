// Task 254 (F-015 barcode): what a read code leads to. A code that fails the format or check digit is never looked up.
import { describe, expect, test, vi } from 'vitest';
import { resolveScannedCode } from '../../../packages/domain-food/src/model/barcode.ts';

describe('resolveScannedCode', () => {
  test.each(['4006381333932', '123', 'abc', ''])('%j is unreadable and is not sent', async (value) => {
    const lookup = vi.fn();
    expect(await resolveScannedCode(value, lookup)).toEqual({ kind: 'unreadable' });
    expect(lookup).not.toHaveBeenCalled();
  });

  test('a known code is found and an unknown one is not_found', async () => {
    const product = { id: 'p1' } as never;
    expect(await resolveScannedCode('4006381333931', async () => ({ ok: true, value: product }))).toEqual({
      kind: 'found',
      product,
    });
    expect(
      await resolveScannedCode('4006381333931', async () => ({ ok: false, error: { kind: 'not_found' } })),
    ).toEqual({ kind: 'not_found' });
  });
});
