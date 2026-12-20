// Task 327 (PT-624): buildGroceryPayload builds nothing without the explicit confirmation, sends only name and quantity
// and logs nothing (T-181).
import { readFileSync } from 'node:fs';
import { describe, expect, test, vi } from 'vitest';
import { buildGroceryPayload } from '@reps/domain-food/model';

const items = [
  { name: 'Lapte', quantity: '2 l' },
  { name: 'Ovăz', quantity: '500 g' },
];

describe('buildGroceryPayload', () => {
  test('builds nothing without a confirmation', () => {
    expect(buildGroceryPayload(items, null)).toEqual({ ok: false, error: { kind: 'not_confirmed' } });
    expect(buildGroceryPayload(items, undefined)).toEqual({ ok: false, error: { kind: 'not_confirmed' } });
    expect(buildGroceryPayload(items, { confirmed: false } as never)).toEqual({
      ok: false,
      error: { kind: 'not_confirmed' },
    });
    expect(buildGroceryPayload(items, {} as never)).toEqual({ ok: false, error: { kind: 'not_confirmed' } });
  });

  test('builds the payload with { confirmed: true }', () => {
    expect(buildGroceryPayload(items, { confirmed: true })).toEqual({ ok: true, value: { items } });
  });

  test('the payload holds only name and quantity', () => {
    const extra = [{ name: 'Pâine', quantity: '1', note: 'secret', accountId: 'a-1' }];
    const result = buildGroceryPayload(extra, { confirmed: true });
    expect(result.ok && result.value.items).toEqual([{ name: 'Pâine', quantity: '1' }]);
    expect(result.ok && Object.keys(result.value.items[0] ?? {}).sort()).toEqual(['name', 'quantity']);
  });

  test('an empty list is invalid items required, once confirmed', () => {
    expect(buildGroceryPayload([], { confirmed: true })).toEqual({
      ok: false,
      error: { kind: 'invalid', field: 'items', code: 'required' },
    });
    expect(buildGroceryPayload([], null)).toEqual({ ok: false, error: { kind: 'not_confirmed' } });
  });

  test('T-181: no item name reaches a log', () => {
    const spies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((m) =>
      vi.spyOn(console, m).mockImplementation(() => {}),
    );
    buildGroceryPayload(items, { confirmed: true });
    buildGroceryPayload(items, null);
    for (const spy of spies) expect(spy).not.toHaveBeenCalled();
    vi.restoreAllMocks();
    expect(readFileSync('packages/domain-food/src/model/grocery-sync.ts', 'utf8')).not.toMatch(/console|logger/);
  });
});
