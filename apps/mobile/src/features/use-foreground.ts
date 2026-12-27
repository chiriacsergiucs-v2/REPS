// Runs `onForeground` when the app comes back from the background, only while the screen is in focus: a screen under
// another one reads at its own next focus. A brief iOS "inactive" (a call banner, the app switcher) is not a return.
// ADR-011, BR-024: a phone left open must not keep revoked data, or yesterday as today, on screen.
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef } from 'react';
import { AppState } from 'react-native';

export function useForeground(onForeground: () => void): void {
  const latest = useRef(onForeground);
  useEffect(() => {
    latest.current = onForeground;
  });
  useFocusEffect(
    useCallback(() => {
      let left = false;
      const subscription = AppState.addEventListener('change', (state) => {
        if (state === 'background') left = true;
        else if (state === 'active' && left) {
          left = false;
          latest.current();
        }
      });
      return () => subscription.remove();
    }, []),
  );
}

/** Whether a failed re-read takes the shown answer away: the server no longer gives it. Any other failure keeps it. */
export const endsAccess = (error: unknown): boolean =>
  typeof error === 'object' &&
  error !== null &&
  'kind' in error &&
  (error.kind === 'denied' || error.kind === 'not_found' || error.kind === 'unauthenticated');
