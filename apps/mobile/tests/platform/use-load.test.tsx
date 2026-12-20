// Task 750 (planning/test-gaps.md row 746): the keyed form of useLoad (Task 786 merged useKeyedLoad into
// features/useLoad.ts). Loads per key, reads as loading for another key's answer, sends `unauthenticated` to sign-in,
// reads again on focus and on `reload`, and shows the error path.
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { ok, err } from '@reps/shared/result';

const mockSignIn = jest.fn();
jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual('react');
  return {
    router: { replace: jest.fn() },
    useFocusEffect: (effect: () => (() => void) | undefined) => useEffect(effect, [effect]),
  };
});

import { useLoad } from '../../src/features/useLoad.ts';

type E = { kind: 'offline' } | { kind: 'unauthenticated' } | { kind: 'boom' };

function deferred<T>() {
  let resolve!: (v: T) => void;
  const promise = new Promise<T>((r) => {
    resolve = r;
  });
  return { promise, resolve };
}

beforeEach(() => mockSignIn.mockClear());

describe('useLoad with a key', () => {
  it('reads nothing while the key is null', async () => {
    const read = jest.fn(async () => ok('x'));
    const { result } = await renderHook(() => useLoad<string, E>(read, { key: null, onUnauthenticated: mockSignIn }));
    expect(result.current[0]).toEqual({ status: 'loading' });
    expect(read).not.toHaveBeenCalled();
  });

  it('loads, then holds the value for the key', async () => {
    const gate = deferred<ReturnType<typeof ok<string>>>();
    const read = jest.fn(() => gate.promise);
    const { result } = await renderHook(() => useLoad<string, E>(read, { key: 'a', onUnauthenticated: mockSignIn }));
    expect(result.current[0]).toEqual({ status: 'loading' });
    await act(async () => gate.resolve(ok('one')));
    await waitFor(() => expect(result.current[0]).toEqual({ status: 'ready', value: 'one' }));
    expect(read).toHaveBeenCalledTimes(1);
  });

  it('reads again on a key change and shows loading, not the previous answer, meanwhile', async () => {
    const second = deferred<ReturnType<typeof ok<string>>>();
    let calls = 0;
    const read = jest.fn(() => (++calls === 1 ? Promise.resolve(ok('for-a')) : second.promise));
    const { result, rerender } = await renderHook(
      ({ k }: { k: string }) => useLoad<string, E>(read, { key: k, onUnauthenticated: mockSignIn }),
      {
        initialProps: { k: 'a' },
      },
    );
    await waitFor(() => expect(result.current[0]).toEqual({ status: 'ready', value: 'for-a' }));
    await rerender({ k: 'b' });
    expect(result.current[0]).toEqual({ status: 'loading' });
    await act(async () => second.resolve(ok('for-b')));
    await waitFor(() => expect(result.current[0]).toEqual({ status: 'ready', value: 'for-b' }));
    expect(read).toHaveBeenCalledTimes(2);
  });

  it('ignores a stale response that arrives after the key changed', async () => {
    const first = deferred<ReturnType<typeof ok<string>>>();
    const second = deferred<ReturnType<typeof ok<string>>>();
    const pending = [first, second];
    const read = jest.fn(() => (pending.shift() ?? second).promise);
    const { result, rerender } = await renderHook(
      ({ k }: { k: string }) => useLoad<string, E>(read, { key: k, onUnauthenticated: mockSignIn }),
      {
        initialProps: { k: 'a' },
      },
    );
    await rerender({ k: 'b' });
    await act(async () => first.resolve(ok('stale-a')));
    expect(result.current[0]).toEqual({ status: 'loading' });
    await act(async () => second.resolve(ok('fresh-b')));
    await waitFor(() => expect(result.current[0]).toEqual({ status: 'ready', value: 'fresh-b' }));
  });

  it('reads again on reload and shows the new answer', async () => {
    let n = 0;
    const read = jest.fn(async () => ok(`v${++n}`));
    const { result } = await renderHook(() => useLoad<string, E>(read, { key: 'a', onUnauthenticated: mockSignIn }));
    await waitFor(() => expect(result.current[0]).toEqual({ status: 'ready', value: 'v1' }));
    await act(async () => result.current[1]());
    await waitFor(() => expect(result.current[0]).toEqual({ status: 'ready', value: 'v2' }));
    expect(read).toHaveBeenCalledTimes(2);
  });

  it('shows an error answer as the error state', async () => {
    const read = jest.fn(async () => err<E>({ kind: 'offline' }));
    const { result } = await renderHook(() => useLoad<string, E>(read, { key: 'a', onUnauthenticated: mockSignIn }));
    await waitFor(() => expect(result.current[0]).toEqual({ status: 'error', error: { kind: 'offline' } }));
    expect(mockSignIn).not.toHaveBeenCalled();
  });

  it('opens sign-in on `unauthenticated` and does not store the answer', async () => {
    const read = jest.fn(async () => err<E>({ kind: 'unauthenticated' }));
    const { result } = await renderHook(() => useLoad<string, E>(read, { key: 'a', onUnauthenticated: mockSignIn }));
    await waitFor(() => expect(mockSignIn).toHaveBeenCalledTimes(1));
    expect(result.current[0]).toEqual({ status: 'loading' });
  });

  it('uses the latest read function when it reads again', async () => {
    const readA = jest.fn(async () => ok('A'));
    const readB = jest.fn(async () => ok('B'));
    const { result, rerender } = await renderHook(
      ({ r }: { r: () => Promise<ReturnType<typeof ok<string>>> }) =>
        useLoad<string, E>(r, { key: 'a', onUnauthenticated: mockSignIn }),
      { initialProps: { r: readA } },
    );
    await waitFor(() => expect(result.current[0]).toEqual({ status: 'ready', value: 'A' }));
    await rerender({ r: readB });
    await act(async () => result.current[1]());
    await waitFor(() => expect(result.current[0]).toEqual({ status: 'ready', value: 'B' }));
  });
});
