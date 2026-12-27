import { useEffect, useRef, type ComponentRef } from 'react';
import { AccessibilityInfo, type GestureResponderEvent, type HostInstance, type Text } from 'react-native';

// The control last pressed in the kit: what opened a modal, when one opens next.
let lastPressed: HostInstance | null = null;

// The focus return still waiting after a modal closed, with the control last pressed at that moment.
let pending: { timer: ReturnType<typeof setTimeout>; opener: HostInstance; pressed: HostInstance | null } | null = null;

export function notePress(event?: GestureResponderEvent) {
  lastPressed = (event?.currentTarget as unknown as HostInstance | undefined) ?? null;
}

/** Names the opener of the next modal when the control last pressed is gone by then (a menu's item). */
export function noteOpener(opener: HostInstance | null) {
  lastPressed = opener;
}

/**
 * Screen-reader focus around a modal (WCAG 2.4.3): `focusTitle`, given to the Modal's `onShow`, moves it to the element
 * holding `titleRef`; when the modal closes it returns to the control that opened it, once the modal is gone. A modal
 * that opens before then cancels that return and, with no press in between, returns to the same control itself.
 */
export function useModalFocus(open: boolean) {
  const titleRef = useRef<ComponentRef<typeof Text>>(null);
  useEffect(() => {
    if (!open) return;
    let opener = lastPressed;
    if (pending) {
      clearTimeout(pending.timer);
      // No press since the last close: the control noted then was inside that modal, or is the same opener.
      if (opener === pending.pressed) opener = pending.opener;
      pending = null;
    }
    return () => {
      // Read now, not when the timer fires: react-native resolves its exports lazily, and by then there may be none.
      const a11y = AccessibilityInfo;
      if (!opener) return;
      const timer = setTimeout(() => {
        pending = null;
        a11y.sendAccessibilityEvent(opener, 'focus');
      }, 500);
      pending = { timer, opener, pressed: lastPressed };
    };
  }, [open]);
  const focusTitle = () => {
    if (titleRef.current) AccessibilityInfo.sendAccessibilityEvent(titleRef.current, 'focus');
  };
  return { titleRef, focusTitle };
}
