// The saved entry a food form starts from (edit, copy, replace), read once per screen: the route does not change while
// mounted.
import { foodData, type FoodEntry } from '@reps/domain-food';
import type { AccountId, Uuid } from '@reps/shared/ids';
import { useEffect, useState } from 'react';

export type SourceLoad =
  | { kind: 'none' }
  | { kind: 'loading' }
  | { kind: 'missing'; offline: boolean }
  | { kind: 'error'; error: { readonly kind: string } }
  | { kind: 'ready'; entry: FoodEntry };

/** `seed` fills the form from the entry; it runs once, when the read answers. */
export function useEntrySource(sourceId: Uuid | null, accountId: AccountId | null, seed: (entry: FoodEntry) => void) {
  const [loaded, setLoaded] = useState<SourceLoad>(sourceId ? { kind: 'loading' } : { kind: 'none' });
  const [attempt, setAttempt] = useState(0);
  const retry = () => {
    setLoaded({ kind: 'loading' });
    setAttempt((n) => n + 1);
  };
  useEffect(() => {
    if (sourceId === null || accountId === null) return;
    let live = true;
    void foodData.getFoodEntry({ entryId: sourceId, accountId }).then((found) => {
      if (!live) return;
      if (!found.ok) {
        const { kind } = found.error;
        return setLoaded(
          kind === 'offline' || kind === 'not_found'
            ? { kind: 'missing', offline: kind === 'offline' }
            : { kind: 'error', error: found.error },
        );
      }
      setLoaded({ kind: 'ready', entry: found.value });
      seed(found.value);
    });
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sourceId, accountId, attempt]);
  return [loaded, setLoaded, retry] as const;
}
