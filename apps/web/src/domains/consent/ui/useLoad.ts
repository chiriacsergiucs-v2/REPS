// A server read held in the screen's own state (ADR-011: no global store); `reload` refetches. A screen refetches when
// the window regains focus, so a confirmed change made elsewhere shows at the next look (SCR-030 State ownership).
import { useCallback, useEffect, useState } from 'react';
import type { Result } from '@reps/shared/result';

export type Load<T, E> = { status: 'loading' } | { status: 'ready'; value: T } | { status: 'error'; error: E };

/** `read` must be stable (useCallback in the caller): a new function is a new read. */
export function useLoad<T, E>(read: () => Promise<Result<T, E>>): [Load<T, E>, () => void] {
  const [state, setState] = useState<Load<T, E>>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    void read().then((result) => {
      if (!live) return;
      // A refetch that fails after a read succeeded (offline focus refetch) keeps the screen it already shows.
      setState((prev) =>
        result.ok
          ? { status: 'ready', value: result.value }
          : prev.status === 'ready'
            ? prev
            : { status: 'error', error: result.error },
      );
    });
    return () => {
      live = false;
    };
  }, [read, attempt]);
  useEffect(() => {
    const onFocus = () => setAttempt((n) => n + 1);
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, []);
  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  return [state, reload];
}
