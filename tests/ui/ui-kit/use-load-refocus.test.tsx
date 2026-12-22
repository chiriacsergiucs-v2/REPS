// Row 102 (Task 882): useLoad and useRefocus refetch on window focus and keep the shown value on a failed refetch.
import { act, renderHook, waitFor } from '@testing-library/react';
import { useCallback } from 'react';
import { describe, expect, test, vi } from 'vitest';
import { err, ok, type Result } from '@reps/shared/result';
import { useLoad } from '../../../apps/web/src/ui-kit/useLoad.ts';
import { useRefocus } from '../../../apps/web/src/ui-kit/useRefocus.ts';

type Read = () => Promise<Result<string, { kind: string }>>;
const focus = () => act(async () => void window.dispatchEvent(new Event('focus')));
const mount = (read: Read) => renderHook(() => useLoad(useCallback(() => read(), [])));

describe('useLoad', () => {
  test('window focus reads again and shows the new value', async () => {
    const read = vi.fn<Read>().mockResolvedValueOnce(ok('vechi')).mockResolvedValue(ok('nou'));
    const { result } = mount(read);
    await waitFor(() => expect(result.current[0]).toEqual({ status: 'ready', value: 'vechi' }));
    await focus();
    expect(read).toHaveBeenCalledTimes(2);
    expect(result.current[0]).toEqual({ status: 'ready', value: 'nou' });
  });

  test('a failed refetch keeps the shown value', async () => {
    const read = vi
      .fn<Read>()
      .mockResolvedValueOnce(ok('vechi'))
      .mockResolvedValue(err({ kind: 'offline' }));
    const { result } = mount(read);
    await waitFor(() => expect(result.current[0].status).toBe('ready'));
    await focus();
    expect(read).toHaveBeenCalledTimes(2);
    expect(result.current[0]).toEqual({ status: 'ready', value: 'vechi' });
  });

  test('a failed first read is an error, and reload recovers from it', async () => {
    const read = vi
      .fn<Read>()
      .mockResolvedValueOnce(err({ kind: 'offline' }))
      .mockResolvedValue(ok('nou'));
    const { result } = mount(read);
    await waitFor(() => expect(result.current[0]).toEqual({ status: 'error', error: { kind: 'offline' } }));
    await act(async () => result.current[1]());
    expect(result.current[0]).toEqual({ status: 'ready', value: 'nou' });
  });
});

describe('useRefocus', () => {
  test('calls the latest callback on focus, once per focus, and not after unmount', async () => {
    const first = vi.fn();
    const second = vi.fn();
    const { rerender, unmount } = renderHook(({ fn }) => useRefocus(fn), { initialProps: { fn: first } });
    rerender({ fn: second });
    await focus();
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
    unmount();
    await focus();
    expect(second).toHaveBeenCalledTimes(1);
  });
});
