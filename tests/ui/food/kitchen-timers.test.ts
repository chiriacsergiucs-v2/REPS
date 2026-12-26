// Task 182 (PT-243): the screen wake lock and the step timer, with a fake lock and fake timers.
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { useStepTimer } from '../../../apps/web/src/domains/food/ui/use-step-timer.ts';
import { useWakeLock } from '../../../apps/web/src/domains/food/ui/use-wake-lock.ts';

const release = vi.fn(async () => {});
const request = vi.fn();
const withLock = () => Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request } });

beforeEach(() => {
  release.mockClear();
  request.mockReset().mockResolvedValue({ release, addEventListener: () => {} });
});
afterEach(() => {
  Reflect.deleteProperty(navigator, 'wakeLock');
  vi.useRealTimers();
});

describe('Task 182 wake lock', () => {
  test('the lock is released on leaving', async () => {
    withLock();
    const view = renderHook(() => useWakeLock(true));
    await act(async () => {});
    expect(request).toHaveBeenCalledWith('screen');
    view.unmount();
    expect(release).toHaveBeenCalledTimes(1);
  });

  test('a rejected request, or no support, leaves the screen usable', async () => {
    request.mockRejectedValue(new Error('denied'));
    withLock();
    const refused = renderHook(() => useWakeLock(true));
    await act(async () => {});
    refused.unmount();
    Reflect.deleteProperty(navigator, 'wakeLock');
    const unsupported = renderHook(() => useWakeLock(true));
    await act(async () => {});
    unsupported.unmount();
    expect(release).not.toHaveBeenCalled();
  });
});

describe('Task 182 step timer', () => {
  test('counts down to 0 and stops', () => {
    vi.useFakeTimers();
    const view = renderHook(() => useStepTimer());
    act(() => void view.result.current.start(2));
    expect(view.result.current.remaining).toBe(2);
    act(() => vi.advanceTimersByTime(1000));
    expect(view.result.current.remaining).toBe(1);
    act(() => vi.advanceTimersByTime(1000));
    expect([view.result.current.remaining, view.result.current.running]).toEqual([0, false]);
    act(() => view.result.current.stop());
    expect(view.result.current.remaining).toBeNull();
  });

  test('a page back from the background shows the set time minus the elapsed time', () => {
    vi.useFakeTimers();
    const view = renderHook(() => useStepTimer());
    act(() => void view.result.current.start(60));
    vi.setSystemTime(Date.now() + 45_000);
    act(() => void document.dispatchEvent(new Event('visibilitychange')));
    expect(view.result.current.remaining).toBe(15);
  });

  test('a time that is not whole seconds above 0 is refused', () => {
    const view = renderHook(() => useStepTimer());
    for (const bad of [0, -1, 1.5, Number.NaN]) expect(view.result.current.start(bad)).toBe(false);
    expect(view.result.current.remaining).toBeNull();
  });
});
