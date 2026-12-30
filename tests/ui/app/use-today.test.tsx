// useToday: a screen left open past midnight moves to the new date when the app comes back to the front.
import { act, renderHook } from '@testing-library/react';
import { describe, expect, test } from 'vitest';
import type { IanaZone, Instant } from '@reps/shared/time';
import { useToday } from '../../../apps/web/src/app/use-today.ts';

const zone = 'Europe/Bucharest' as IanaZone;

describe('useToday', () => {
  test.each([
    ['focus', window],
    ['visibilitychange', document],
  ] as const)('reads the date again on %s, across midnight', (event, target) => {
    let instant = '2026-12-08T21:59:00.000Z' as Instant; // 23:59 in Bucharest
    const now = () => instant;
    const { result } = renderHook(() => useToday(now, zone));
    expect(result.current).toBe('2026-12-08');
    instant = '2026-12-08T22:01:00.000Z' as Instant;
    expect(result.current).toBe('2026-12-08');
    act(() => void target.dispatchEvent(new Event(event)));
    expect(result.current).toBe('2026-12-09');
  });
});
