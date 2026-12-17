// A server read held in the screen's own state with the account and the subject it answers for (ADR-011: no global store).
// An answer for another key reads as loading, so a changed account, date, month or id never shows the previous answer. It
// reads again when the screen comes into focus, so a change confirmed elsewhere shows at the next look; `reload` reads
// again at once. An answer `unauthenticated` sends the person to sign in (SM-3 row 18).
import { useFocusEffect } from 'expo-router';
import type { Result } from '@ritm/shared/result';
import { useCallback, useEffect, useRef, useState } from 'react';
import { strengthRoutes } from '../routes.ts';

export type KeyedLoad<T, E> = { status: 'loading' } | { status: 'ready'; value: T } | { status: 'error'; error: E };

/** `key` is null while there is no account: nothing is read. */
export function useKeyedLoad<T, E extends { kind: string }>(
  key: string | null,
  read: () => Promise<Result<T, E>>,
): [KeyedLoad<T, E>, () => void] {
  const [stored, setStored] = useState<{ key: string; load: KeyedLoad<T, E> } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const latest = useRef(read);
  useEffect(() => {
    latest.current = read;
  });
  useFocusEffect(
    useCallback(() => {
      if (key === null) return;
      let live = true;
      void latest.current().then((result) => {
        if (!live) return;
        if (!result.ok && result.error.kind === 'unauthenticated') return strengthRoutes.signIn();
        setStored({
          key,
          load: result.ok ? { status: 'ready', value: result.value } : { status: 'error', error: result.error },
        });
      });
      return () => {
        live = false;
      };
      // `attempt` is the reload trigger: a new value reads again.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [key, attempt]),
  );
  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  return [stored && stored.key === key ? stored.load : { status: 'loading' }, reload];
}
