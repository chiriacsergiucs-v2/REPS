import { useEffect, useRef, useState, type ComponentRef, type RefCallback } from 'react';
import { AccessibilityInfo, type Text, type View } from 'react-native';

/**
 * Screen-reader focus for a form that opens away from the control that opened it (WCAG 2.4.3): when `openKey` becomes a
 * key, focus moves to the element holding `headingRef`; when the form closes, it returns to the control registered with
 * `openerRef(key)`. `openKey` is null while no form is open.
 */
export function useFormFocus(openKey: string | null) {
  const headingRef = useRef<ComponentRef<typeof Text>>(null);
  const [openers] = useState(() => new Map<string, ComponentRef<typeof View>>());
  const previous = useRef(openKey);
  useEffect(() => {
    const before = previous.current;
    if (openKey === before) return;
    previous.current = openKey;
    const target = openKey !== null ? headingRef.current : before !== null ? openers.get(before) : undefined;
    if (target) AccessibilityInfo.sendAccessibilityEvent(target, 'focus');
  }, [openKey, openers]);
  const openerRef =
    (key: string): RefCallback<ComponentRef<typeof View>> =>
    (element) => {
      if (element) openers.set(key, element);
      else openers.delete(key);
    };
  return { headingRef, openerRef };
}
