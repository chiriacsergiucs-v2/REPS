// A held press (touch or mouse) on a list row (Task 204): half a second without moving, or the context menu gesture. The
// click that follows a long press is swallowed, so the row's link does not open.
import { useEffect, useRef, type PointerEvent, type SyntheticEvent } from 'react';

const HOLD_MS = 500;
const SLOP_PX = 10;

export function useLongPress(onLongPress: (() => void) | undefined) {
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const start = useRef({ x: 0, y: 0 });
  const fired = useRef(false);
  const cancel = () => clearTimeout(timer.current);
  useEffect(() => cancel, []);
  if (!onLongPress) return {};
  const fire = () => {
    cancel();
    fired.current = true;
    onLongPress();
  };
  return {
    onPointerDown: (event: PointerEvent) => {
      fired.current = false;
      start.current = { x: event.clientX, y: event.clientY };
      cancel();
      timer.current = setTimeout(fire, HOLD_MS);
    },
    onPointerMove: (event: PointerEvent) => {
      if (Math.hypot(event.clientX - start.current.x, event.clientY - start.current.y) > SLOP_PX) cancel();
    },
    onPointerUp: cancel,
    onPointerCancel: cancel,
    onPointerLeave: cancel,
    // A key press is never the click of a long press, so Enter is not swallowed.
    onKeyDown: () => {
      fired.current = false;
    },
    onContextMenu: (event: SyntheticEvent) => {
      event.preventDefault();
      if (!fired.current) fire();
    },
    onClickCapture: (event: SyntheticEvent) => {
      if (!fired.current) return;
      fired.current = false;
      event.preventDefault();
      event.stopPropagation();
    },
  };
}
