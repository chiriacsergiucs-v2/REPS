// A server read held in the screen's own state (ADR-011: no global store). It reads when the screen comes into focus, so
// a change confirmed elsewhere shows at the next look (the native counterpart of the web's refetch on window focus);
// `reload` reads again, and
// `refresh` also settles once that read has answered (pull to refresh).
// Task 786: the one focus-aware load hook of the app; it also covers the keyed reads of the strength screens (the former
// `strength/use-keyed-load.ts`). With `key`, the answer is held with the account and the subject it answers for: an answer
// for another key reads as loading, so a changed account, date, month or id never shows the previous answer; a null key
// reads nothing; and `onUnauthenticated` runs instead of storing an `unauthenticated` answer (SM-3 row 18).
import { useFocusEffect } from 'expo-router';
import type { Result } from '@reps/shared/result';
import { useCallback, useEffect, useRef, useState } from 'react';

export type Load<T, E> = { status: 'loading' } | { status: 'ready'; value: T } | { status: 'error'; error: E };

/** The keyed form: `key` is null while there is nothing to read for (no account yet); it reads again when `key` changes. */
export type LoadOptions = {
  key: string | null;
  /** Runs for an `unauthenticated` answer, which is then not stored (the screen stays loading); without it, that answer
   * is stored as the error. */
  onUnauthenticated?: () => void;
};

/** `read` must be stable (useCallback in the caller): a new function is a new read. */
export function useLoad<T, E>(read: () => Promise<Result<T, E>>): [Load<T, E>, () => void, () => Promise<void>];
/** Keyed: `read` need not be stable; the latest one is used when `key` changes, on focus and on `reload`. */
export function useLoad<T, E extends { kind: string }>(
  read: () => Promise<Result<T, E>>,
  options: LoadOptions,
): [Load<T, E>, () => void, () => Promise<void>];
export function useLoad<T, E>(
  read: () => Promise<Result<T, E>>,
  options?: LoadOptions,
): [Load<T, E>, () => void, () => Promise<void>] {
  const keyed = options !== undefined;
  const key = keyed ? options.key : undefined;
  // `undefined` is the unkeyed form: its stored answer always matches.
  const [stored, setStored] = useState<{ key: string | undefined; load: Load<T, E> } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const waiting = useRef<(() => void)[]>([]); // the refreshes not yet answered
  const latest = useRef({ read, onUnauthenticated: options?.onUnauthenticated });
  useEffect(() => {
    latest.current = { read, onUnauthenticated: options?.onUnauthenticated };
  });
  // Unkeyed, a new `read` is a new read; keyed, a new `key` is.
  const trigger: unknown = keyed ? key : read;
  // A null key forgets the answer, so the same key later reads as loading, never as the old rows (BR-024, Task 798).
  if (key === null && stored !== null) setStored(null);
  useFocusEffect(
    useCallback(() => {
      if (key === null) return;
      let live = true;
      void latest.current.read().then((result) => {
        if (!live) return;
        for (const done of waiting.current.splice(0)) done();
        const { onUnauthenticated } = latest.current;
        if (!result.ok && onUnauthenticated && isUnauthenticated(result.error)) return onUnauthenticated();
        setStored({
          key,
          load: result.ok ? { status: 'ready', value: result.value } : { status: 'error', error: result.error },
        });
      });
      return () => {
        live = false;
      };
      // `trigger` stands for `read` or `key`, `attempt` is the reload trigger: a new value reads again.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [trigger, attempt]),
  );
  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  const idle = key === null;
  const refresh = useCallback(
    () =>
      new Promise<void>((resolve) => {
        if (idle) return resolve();
        waiting.current.push(resolve);
        setAttempt((n) => n + 1);
      }),
    [idle],
  );
  return [stored && stored.key === key ? stored.load : { status: 'loading' }, reload, refresh];
}

function isUnauthenticated(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'kind' in error && error.kind === 'unauthenticated';
}
