// The one load hook of the web app: a server read held in the screen's own state (ADR-011: no global store); `reload`
// refetches, and so does the window regaining focus unless the caller opts out.
import { useCallback, useEffect, useState } from 'react';
import type { Result } from '@reps/shared/result';
import { useRefocus } from './useRefocus.ts';

export type Load<T, E = { readonly kind: string }> =
  { status: 'loading' } | { status: 'ready'; value: T } | { status: 'error'; error: E };

/** `read` must be stable (useCallback in the caller): a new function is a new read. */
export function useLoad<T, E>(
  read: () => Promise<Result<T, E>>,
  { refocus = true }: { refocus?: boolean } = {},
): [Load<T, E>, () => void] {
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
  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  useRefocus(() => {
    if (refocus) reload();
  });
  return [state, reload];
}
