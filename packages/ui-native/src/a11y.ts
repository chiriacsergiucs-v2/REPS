import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Platform } from 'react-native';

/**
 * Speaks a message to the screen reader when it appears or changes. By default only on iOS, where
 * `accessibilityLiveRegion` does nothing; `everywhere` is for text no live region covers on Android. With `onMount`
 * false, the text the component mounted with stays quiet and only later changes are spoken.
 */
export function useAnnounce(message: string | null | undefined, { everywhere = false, onMount = true } = {}) {
  const mounted = useRef(false);
  useEffect(() => {
    const first = !mounted.current;
    mounted.current = true;
    if (first && !onMount) return;
    if (message && (everywhere || Platform.OS === 'ios')) AccessibilityInfo.announceForAccessibility(message);
  }, [message, everywhere, onMount]);
}

/** True while the person asked the system for less motion. */
export function useReduceMotion(): boolean {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    let live = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((value) => {
      if (live) setReduce(value);
    });
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduce);
    return () => {
      live = false;
      subscription?.remove();
    };
  }, []);
  return reduce;
}
