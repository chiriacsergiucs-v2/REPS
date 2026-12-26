import { useEffect, useRef, type ComponentRef } from 'react';
import { AccessibilityInfo, type GestureResponderEvent, type HostInstance, type Text } from 'react-native';

// The control last pressed in the kit: what opened a modal, when one opens next.
let lastPressed: HostInstance | null = null;

export function notePress(event?: GestureResponderEvent) {
  lastPressed = (event?.currentTarget as unknown as HostInstance | undefined) ?? null;
}

/** Names the opener of the next modal when the control last pressed is gone by then (a menu's item). */
export function noteOpener(opener: HostInstance | null) {
  lastPressed = opener;
}

/**
 * Screen-reader focus around a modal (WCAG 2.4.3): `focusTitle`, given to the Modal's `onShow`, moves it to the element
 * holding `titleRef`; when the modal closes it returns to the control that opened it, once the modal is gone.
 */
export function useModalFocus(open: boolean) {
  const titleRef = useRef<ComponentRef<typeof Text>>(null);
  useEffect(() => {
    if (!open) return;
    const opener = lastPressed;
    return () => {
      // Read now, not when the timer fires: react-native resolves its exports lazily, and by then there may be none.
      const a11y = AccessibilityInfo;
      if (opener) setTimeout(() => a11y.sendAccessibilityEvent(opener, 'focus'), 500);
    };
  }, [open]);
  const focusTitle = () => {
    if (titleRef.current) AccessibilityInfo.sendAccessibilityEvent(titleRef.current, 'focus');
  };
  return { titleRef, focusTitle };
}
