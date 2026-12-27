// Runs `onRefocus` each time the screen comes back into focus, never on its first focus (the mount reads already), and
// when the app returns from the background with the screen in focus. `background` is true for the second: that re-read
// shows no loading state and its failure keeps the shown answer (see `endsAccess`), so an open form stays.
// Tab screens stay mounted under the screens pushed over them, so a mount-only read would show data from before a
// change made on a pushed screen (Tasks 777, 778, 779).
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef } from 'react';
import { useForeground } from './use-foreground.ts';

export function useRefocus(onRefocus: (background: boolean) => void): void {
  const first = useRef(true);
  const latest = useRef(onRefocus);
  useEffect(() => {
    latest.current = onRefocus;
  });
  useFocusEffect(
    useCallback(() => {
      if (first.current) {
        first.current = false;
        return;
      }
      latest.current(false);
    }, []),
  );
  useForeground(() => latest.current(true));
}
