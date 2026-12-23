// Deleting a row takes the focused control with it. `watch(row, fallback)` is called before the delete: once the row
// has left the page and nothing else holds focus, the next (or previous) row's first control takes it, else `fallback`.
import { useCallback, useEffect, useRef } from 'react';

const FOCUSABLE = 'a[href], button, input, select, textarea';

export function useFocusAfterRemoval(): (row: Element | null, fallback: () => HTMLElement | null) => void {
  const pending = useRef<{ row: Element; neighbour: Element | null; fallback: () => HTMLElement | null } | null>(null);
  useEffect(() => {
    const removed = pending.current;
    if (!removed || removed.row.isConnected) return;
    pending.current = null;
    if (document.activeElement && document.activeElement !== document.body) return;
    const next = removed.neighbour?.isConnected ? removed.neighbour.querySelector<HTMLElement>(FOCUSABLE) : null;
    (next ?? removed.fallback())?.focus();
  });
  return useCallback((row, fallback) => {
    pending.current = row ? { row, neighbour: row.nextElementSibling ?? row.previousElementSibling, fallback } : null;
  }, []);
}
