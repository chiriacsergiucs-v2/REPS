// Audit A2-5 (ADR-011, BR-024): the return from the background reads again, quietly. Only `background` then `active`
// counts; a passing failure keeps the shown answer and an ended access takes it away.
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { AppState, type AppStateStatus } from 'react-native';
import { err, ok, type Result } from '@reps/shared/result';

jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual('react');
  return {
    router: { replace: jest.fn() },
    useFocusEffect: (effect: () => (() => void) | undefined) => useEffect(effect, [effect]),
  };
});

import { useForeground } from '../../src/features/use-foreground.ts';
import { useLoad } from '../../src/features/useLoad.ts';
import { useRefocus } from '../../src/features/use-refocus.ts';

type E = { kind: 'offline' | 'denied' | 'not_found' | 'unauthenticated' };

const listeners = new Set<(state: AppStateStatus) => void>();
const go = (...states: AppStateStatus[]) =>
  act(async () => {
    for (const state of states) for (const listener of [...listeners]) listener(state);
  });

beforeEach(() => {
  listeners.clear();
  jest.spyOn(AppState, 'addEventListener').mockImplementation(((_type: string, fn: (s: AppStateStatus) => void) => {
    listeners.add(fn);
    return { remove: () => listeners.delete(fn) };
  }) as never);
});

describe('useForeground', () => {
  it('runs on the return from the background, not after a brief inactive', async () => {
    const run = jest.fn();
    const { unmount } = await renderHook(() => useForeground(run));
    await go('inactive', 'active');
    expect(run).not.toHaveBeenCalled();
    await go('inactive', 'background', 'inactive', 'active');
    expect(run).toHaveBeenCalledTimes(1);
    await go('active');
    expect(run).toHaveBeenCalledTimes(1);
    await unmount();
    expect(listeners.size).toBe(0);
  });

  it('tells a refocus caller that the read follows a return to the app', async () => {
    const run = jest.fn();
    await renderHook(() => useRefocus(run));
    await go('background', 'active');
    expect(run.mock.calls).toEqual([[true]]);
  });
});

describe('useLoad after a return to the app', () => {
  const open = async (second: Result<string, E>) => {
    const read = jest.fn<Promise<Result<string, E>>, []>().mockResolvedValueOnce(ok('first')).mockResolvedValue(second);
    const states: string[] = [];
    const { result } = await renderHook(() => {
      const load = useLoad<string, E>(read, { key: 'a' });
      states.push(load[0].status);
      return load;
    });
    await waitFor(() => expect(result.current[0].status).toBe('ready'));
    states.length = 0;
    await go('background', 'active');
    await waitFor(() => expect(read).toHaveBeenCalledTimes(2));
    return { result, states };
  };

  it('shows the new answer without a loading state', async () => {
    const { result, states } = await open(ok('second'));
    await waitFor(() => expect(result.current[0]).toEqual({ status: 'ready', value: 'second' }));
    expect(states).not.toContain('loading');
  });

  it('keeps the shown answer after a passing failure', async () => {
    const { result } = await open(err<E>({ kind: 'offline' }));
    expect(result.current[0]).toEqual({ status: 'ready', value: 'first' });
  });

  it.each(['denied', 'not_found', 'unauthenticated'] as const)('takes the answer away on %s', async (kind) => {
    const { result } = await open(err<E>({ kind }));
    await waitFor(() => expect(result.current[0]).toEqual({ status: 'error', error: { kind } }));
  });
});
