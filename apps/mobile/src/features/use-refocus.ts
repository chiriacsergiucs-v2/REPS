// Runs `onRefocus` each time the screen comes back into focus, never on its first focus (the mount reads already).
// Tab screens stay mounted under the screens pushed over them, so a mount-only read would show data from before a
// change made on a pushed screen (Tasks 777, 778, 779).
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef } from 'react';

export function useRefocus(onRefocus: () => void): void {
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
      latest.current();
    }, []),
  );
}
