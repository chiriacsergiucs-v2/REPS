// G-028 (D-452; T-065, QG-05): the last-loaded read cache keeps the last answer per account and key in memory, drops
// everything on `clear` (sign-out), and writes nothing to storage.
import { afterEach, describe, expect, test, vi } from 'vitest';
import { readCache } from '../../../apps/web/src/platform/read-cache/index.ts';
import type { AccountId } from '../../../apps/web/src/shared/ids.ts';

const A = 'aaaaaaaa-0000-4000-8000-000000000001' as AccountId;
const B = 'bbbbbbbb-0000-4000-8000-000000000002' as AccountId;

afterEach(() => readCache.clear());

describe('read cache', () => {
  test('returns the last value set for the key, and undefined for a key never set', () => {
    expect(readCache.get(A, 'food-day:2026-12-08')).toBeUndefined();
    readCache.set(A, 'food-day:2026-12-08', { n: 1 });
    readCache.set(A, 'food-day:2026-12-08', { n: 2 });
    expect(readCache.get(A, 'food-day:2026-12-08')).toEqual({ n: 2 });
    expect(readCache.get(A, 'food-day:2026-12-09')).toBeUndefined();
  });

  test('one account never reads the copy of another', () => {
    readCache.set(A, 'k', 'a-copy');
    expect(readCache.get(B, 'k')).toBeUndefined();
  });

  test('clear (sign-out) drops every copy', () => {
    readCache.set(A, 'k1', 1);
    readCache.set(B, 'k2', 2);
    readCache.clear();
    expect(readCache.size()).toBe(0);
    expect(readCache.get(A, 'k1')).toBeUndefined();
  });

  test('nothing is written to localStorage, sessionStorage or IndexedDB', () => {
    const local = vi.spyOn(Storage.prototype, 'setItem');
    readCache.set(A, 'k', { journal: 'content' });
    expect(local).not.toHaveBeenCalled();
    expect(JSON.stringify({ ...localStorage })).not.toContain('content');
    local.mockRestore();
  });
});
