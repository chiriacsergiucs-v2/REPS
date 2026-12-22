import { useEffect, useState } from 'react';
import { AccessibilityInfo, Platform } from 'react-native';

/**
 * Speaks a message to the screen reader when it appears or changes. By default only on iOS, where
 * `accessibilityLiveRegion` does nothing; pass `everywhere` for text that no live region covers on Android.
 */
export function useAnnounce(message: string | null | undefined, everywhere = false) {
  useEffect(() => {
    if (message && (everywhere || Platform.OS === 'ios')) AccessibilityInfo.announceForAccessibility(message);
  }, [message, everywhere]);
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
