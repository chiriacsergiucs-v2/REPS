import { useEffect, useRef, useState, type ComponentRef, type RefCallback } from 'react';
import { AccessibilityInfo, type HostInstance, type Text, type View } from 'react-native';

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

/** One refused submit: its messages and the key of the first invalid field. A new object for every attempt. */
export type SubmitAttempt = { messages: readonly string[]; field?: string | undefined };

/**
 * A refused submit (WCAG 3.3.1, 4.1.3): each new `attempt` speaks all of its errors once, also when they are the same as
 * the attempt before, and moves screen-reader focus to the first invalid field, registered with the returned `fieldRef`.
 */
export function useSubmitErrors(attempt: SubmitAttempt | null) {
  const [fields] = useState(() => new Map<string, HostInstance>());
  // An effect, so it runs after the fields' own error captions and banners have spoken.
  useEffect(() => {
    if (!attempt) return;
    const target = attempt.field === undefined ? undefined : fields.get(attempt.field);
    if (target) AccessibilityInfo.sendAccessibilityEvent(target, 'focus');
    // Queued behind the focused field's own reading (iOS); with no field it replaces the captions' speech.
    AccessibilityInfo.announceForAccessibilityWithOptions([...new Set(attempt.messages)].join(' '), {
      queue: target !== undefined,
    });
  }, [attempt, fields]);
  return (key: string): RefCallback<HostInstance> =>
    (element) => {
      if (element) fields.set(key, element);
      else fields.delete(key);
    };
}
