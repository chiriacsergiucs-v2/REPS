// A view swap (a form, a preview or a result taking another's place) can remove the focused control. When `view`
// changes and nothing holds focus any more, `target` takes it. `view` is null or undefined while there is nothing to
// compare with (still loading), so arriving at a screen moves no focus.
import { useEffect, useRef } from 'react';

export function useFocusWhenLost(
  view: string | number | boolean | null | undefined,
  target: () => HTMLElement | null | undefined,
): void {
  const previous = useRef(view);
  useEffect(() => {
    const before = previous.current;
    previous.current = view;
    if (before === view || before === null || before === undefined) return;
    if (document.activeElement && document.activeElement !== document.body) return;
    target()?.focus();
  });
}
