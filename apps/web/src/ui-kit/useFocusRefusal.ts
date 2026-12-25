// A refused submit moves focus to the first invalid field inside `box`, so a screen reader reads the field and its error
// (WCAG 3.3.1, 4.1.3). Call `refused()` together with setting the errors: every refusal focuses again, also when the
// message did not change.
import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { focusFirstInvalid } from './focusFirstInvalid.ts';

export function useFocusRefusal<T extends HTMLElement>(): [box: RefObject<T | null>, refused: () => void] {
  const box = useRef<T>(null);
  const [refusals, setRefusals] = useState(0);
  useEffect(() => {
    if (refusals > 0) focusFirstInvalid(box.current);
  }, [refusals]);
  return [box, useCallback(() => setRefusals((n) => n + 1), [])];
}
