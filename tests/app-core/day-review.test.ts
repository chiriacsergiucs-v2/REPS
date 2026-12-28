// Task 234 (F-039): the reviewed mark of a food day, shared by the web and the Expo app.
import { describe, expect, test, vi } from 'vitest';
import { loadDayReview, markDayReviewed, type DayReviewRead } from '../../packages/app-core/src/day-review.ts';
import { err, ok } from '../../packages/shared/src/result.ts';

const account = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' as never;
const date = '2026-12-28' as never;
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

async function read(answer: unknown, shown: DayReviewRead = null) {
  let next = shown;
  loadDayReview({ getDayReview: async () => answer as never }, account, date, (change) => {
    next = change(next);
  });
  await flush();
  return next;
}

describe('day review', () => {
  test('a failed read shows an error, offline shows nothing, and neither drops a shown mark', async () => {
    const ready: DayReviewRead = { kind: 'ready', marked: true };
    expect(await read(err({ kind: 'invalid' }))).toEqual({ kind: 'error' });
    expect(await read(err({ kind: 'offline' }))).toBeNull();
    expect(await read(err({ kind: 'invalid' }), ready)).toEqual(ready);
    expect(await read(ok(null))).toEqual({ kind: 'ready', marked: false });
  });

  test('a dropped read changes nothing', async () => {
    const onRead = vi.fn();
    loadDayReview({ getDayReview: async () => ok(null) }, account, date, onRead)();
    await flush();
    expect(onRead).not.toHaveBeenCalled();
  });

  test('marking sets and unmarking clears, under one pending key', async () => {
    const reviews = { setDayReviewed: vi.fn(), clearDayReview: vi.fn() };
    const keys: unknown[] = [];
    const pending = {
      pendingKey: (...parts: unknown[]) => parts.join('|'),
      runWithPending: (key: unknown, _payload: unknown, run: (id: string) => unknown) => {
        keys.push(key);
        return run('op');
      },
    } as never;
    await markDayReviewed(pending, reviews, account, date, true);
    await markDayReviewed(pending, reviews, account, date, false);
    const meta = { operationId: 'op', accountId: account };
    expect(reviews.setDayReviewed).toHaveBeenCalledWith({ date }, meta);
    expect(reviews.clearDayReview).toHaveBeenCalledWith({ date }, meta);
    expect(keys[0]).toBe(keys[1]);
  });
});
