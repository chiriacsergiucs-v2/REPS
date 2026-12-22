// A `useFocusEffect` for Jest that can be fired again: `refocus()` blurs and focuses every mounted screen, as coming back
// from a pushed screen does. Use it in `jest.mock('expo-router', …)` through `jest.requireActual`.
import { act } from '@testing-library/react-native';
import { useEffect } from 'react';

type Effect = () => (() => void) | undefined;
let focused = true;
/** While false, a newly mounted or changed effect waits for `refocus()`, as on a screen that is not in front. */
export const setFocused = (next: boolean): void => {
  focused = next;
};
const entries = new Set<{ effect: Effect; cleanup: (() => void) | undefined }>();

export function useFocusEffect(effect: Effect): void {
  useEffect(() => {
    const entry = { effect, cleanup: focused ? (effect() ?? undefined) : undefined };
    entries.add(entry);
    return () => {
      entries.delete(entry);
      entry.cleanup?.();
    };
  }, [effect]);
}

export async function refocus(): Promise<void> {
  await act(async () => {
    for (const entry of [...entries]) {
      entry.cleanup?.();
      entry.cleanup = entry.effect() ?? undefined;
    }
  });
}
