// Test catch-up (planning/test-gaps.md: Task 777 use-refocus part, Task 786 keyed and unkeyed useLoad). The keyed
// loading, key change, stale answer and reload are already in tests/platform/use-load.test.tsx.
import { err, ok, type Result } from '@reps/shared/result';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { refocus } from './catchup-app-focus.ts';

jest.mock('expo-router', () => ({
  router: { replace: jest.fn() },
  useFocusEffect: (effect: () => undefined) => jest.requireActual('./catchup-app-focus.ts').useFocusEffect(effect),
}));

import { useLoad } from '../../src/features/useLoad.ts';
import { useRefocus } from '../../src/features/use-refocus.ts';

type E = { kind: 'offline' } | { kind: 'unauthenticated' };

describe('useRefocus', () => {
  it('does nothing on the first focus and runs once for each later one, with the latest callback', async () => {
    const first = jest.fn();
    const second = jest.fn();
    const { rerender } = await renderHook(({ run }: { run: () => void }) => useRefocus(run), {
      initialProps: { run: first },
    });
    expect(first).not.toHaveBeenCalled();
    await refocus();
    expect(first).toHaveBeenCalledTimes(1);
    await rerender({ run: second });
    expect(second).not.toHaveBeenCalled();
    await refocus();
    expect(second).toHaveBeenCalledTimes(1);
    expect(first).toHaveBeenCalledTimes(1);
  });
});

describe('useLoad without a key', () => {
  it('reads once on mount, again on focus, and keeps the old value while it reads again', async () => {
    let release: (value: Result<string, E>) => void = () => undefined;
    const read = jest
      .fn<Promise<Result<string, E>>, []>()
      .mockResolvedValueOnce(ok('old'))
      .mockReturnValueOnce(new Promise((resolve) => (release = resolve)));
    const { result } = await renderHook(() => useLoad<string, E>(read));
    await waitFor(() => expect(result.current[0]).toEqual({ status: 'ready', value: 'old' }));
    expect(read).toHaveBeenCalledTimes(1);
    await refocus();
    expect(read).toHaveBeenCalledTimes(2);
    expect(result.current[0]).toEqual({ status: 'ready', value: 'old' });
    await act(async () => release(ok('new')));
    expect(result.current[0]).toEqual({ status: 'ready', value: 'new' });
  });

  it('reads again for a new read function', async () => {
    const one = async (): Promise<Result<string, E>> => ok('one');
    const two = jest.fn(async (): Promise<Result<string, E>> => ok('two'));
    const { result, rerender } = await renderHook(
      ({ read }: { read: () => Promise<Result<string, E>> }) => useLoad<string, E>(read),
      { initialProps: { read: one } },
    );
    await waitFor(() => expect(result.current[0]).toEqual({ status: 'ready', value: 'one' }));
    await rerender({ read: two });
    await waitFor(() => expect(result.current[0]).toEqual({ status: 'ready', value: 'two' }));
    expect(two).toHaveBeenCalledTimes(1);
  });
});

describe('useLoad with a key and no onUnauthenticated', () => {
  it('stores an unauthenticated answer as the error', async () => {
    const read = async (): Promise<Result<string, E>> => err({ kind: 'unauthenticated' });
    const { result } = await renderHook(() => useLoad<string, E>(read, { key: 'a' }));
    await waitFor(() => expect(result.current[0]).toEqual({ status: 'error', error: { kind: 'unauthenticated' } }));
  });
});
