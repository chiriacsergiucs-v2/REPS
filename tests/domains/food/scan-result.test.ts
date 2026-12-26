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

describe('resolveScannedCode own foods first (Task 291)', () => {
  const CODE = '4006381333931';
  const catalog = vi.fn(async () => ({ ok: true as const, value: { id: 'p1' } as never }));

  test('an own food with the code wins and the catalog is not asked', async () => {
    catalog.mockClear();
    const food = { id: 'mine' };
    const own = vi.fn(async () => ({ ok: true as const, value: food }));
    expect(await resolveScannedCode(CODE, catalog, own)).toEqual({ kind: 'own', food });
    expect(own).toHaveBeenCalledWith(CODE);
    expect(catalog).not.toHaveBeenCalled();
  });

  test('without an own food the catalog is asked', async () => {
    const done = await resolveScannedCode(CODE, catalog, async () => ({ ok: true, value: null }));
    expect(done.kind).toBe('found');
  });

  test('a failed read of the own foods is failed, not a catalog lookup', async () => {
    catalog.mockClear();
    const done = await resolveScannedCode(CODE, catalog, async () => ({ ok: false, error: { kind: 'offline' } }));
    expect(done).toEqual({ kind: 'failed', error: { kind: 'offline' } });
    expect(catalog).not.toHaveBeenCalled();
  });

  test('an unreadable code asks neither', async () => {
    const own = vi.fn();
    expect(await resolveScannedCode('123', catalog, own)).toEqual({ kind: 'unreadable' });
    expect(own).not.toHaveBeenCalled();
  });

  test('another catalog failure is failed with its error', async () => {
    const done = await resolveScannedCode(CODE, async () => ({ ok: false, error: { kind: 'unconfirmed' } }));
    expect(done).toEqual({ kind: 'failed', error: { kind: 'unconfirmed' } });
  });
});
