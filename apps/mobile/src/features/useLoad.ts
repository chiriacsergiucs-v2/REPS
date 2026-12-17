// A server read held in the screen's own state (ADR-011: no global store). It reads when the screen comes into focus, so
// a change confirmed elsewhere shows at the next look (the native counterpart of the web's refetch on window focus);
// `reload` reads again.
import { useFocusEffect } from 'expo-router';
import type { Result } from '@reps/shared/result';
import { useCallback, useState } from 'react';

export type Load<T, E> = { status: 'loading' } | { status: 'ready'; value: T } | { status: 'error'; error: E };

/** `read` must be stable (useCallback in the caller): a new function is a new read. */
export function useLoad<T, E>(read: () => Promise<Result<T, E>>): [Load<T, E>, () => void] {
  const [state, setState] = useState<Load<T, E>>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  useFocusEffect(
    useCallback(() => {
      let live = true;
      void read().then((result) => {
        if (!live) return;
        setState(result.ok ? { status: 'ready', value: result.value } : { status: 'error', error: result.error });
      });
      return () => {
        live = false;
      };
      // `attempt` is the reload trigger: a new value reads again.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [read, attempt]),
  );
  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  return [state, reload];
}
