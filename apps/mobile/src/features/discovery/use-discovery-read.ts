// The two ways these screens read. Neither lets a failed re-read take away a form with typed text.
import type { Result } from '@reps/shared/result';
import { ok } from '@reps/shared/result';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Load } from '../useLoad.ts';
import { endsAccess } from '../use-foreground.ts';

/** Reads once, and again on `reload`: nothing reads behind a form while it is typed in. `read` must be stable. */
export function useReadOnce<T, E>(read: () => Promise<Result<T, E>>): [Load<T, E>, () => void] {
  const [load, setLoad] = useState<Load<T, E>>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    void read().then((result) => {
      if (!live) return;
      setLoad(result.ok ? { status: 'ready', value: result.value } : { status: 'error', error: result.error });
    });
    return () => {
      live = false;
    };
  }, [read, attempt]);
  const reload = useCallback(() => {
    setLoad({ status: 'loading' });
    setAttempt((n) => n + 1);
  }, []);
  return [load, reload];
}

/** For `useLoad`, which reads again on focus: a failed re-read keeps the last answer unless it ends the access. */
export function useKeptRead<T, E>(read: () => Promise<Result<T, E>>): () => Promise<Result<T, E>> {
  const held = useRef<{ value: T } | null>(null);
  return useCallback(async () => {
    const result = await read();
    if (!result.ok && held.current && !endsAccess(result.error)) return ok(held.current.value);
    held.current = result.ok ? { value: result.value } : null;
    return result;
  }, [read]);
}
