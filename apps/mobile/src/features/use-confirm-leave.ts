// The question before a screen with unsaved input is left (Android back, the iOS swipe, the Back button). One call per
// screen: a second dirty guard on the same route would ask twice, so a screen with several forms passes their union. A
// screen that mounts parts with their own `useConfirmLeave` (a slot, a widget) wraps them in a `LeaveScope`: they then
// report to the screen's one guard instead of making their own.
import { usePreventRemove } from 'expo-router';
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { confirmDiscard } from './confirm-discard.ts';
import { clearLeavingForSignIn, isLeavingForSignIn } from './routes.ts';

/** Registers one dirty part and returns the function that removes it. */
type Hold = () => () => void;

const LeaveScopeContext = createContext<Hold | null>(null);
export const LeaveScope = LeaveScopeContext.Provider;

/** `dirty` while any part inside `<LeaveScope value={hold}>` is; the screen passes it to its own `useConfirmLeave`. */
export function useLeaveScope(): { dirty: boolean; hold: Hold } {
  const [held, setHeld] = useState(0);
  const hold = useCallback(() => {
    setHeld((n) => n + 1);
    return () => setHeld((n) => n - 1);
  }, []);
  return { dirty: held > 0, hold };
}

/** `left` is set by the screen itself before it leaves on its own (a finished or discarded workout). */
export function useConfirmLeave(dirty: boolean, left?: { readonly current: boolean }): void {
  const hold = useContext(LeaveScopeContext);
  useEffect(clearLeavingForSignIn, []);
  useEffect(() => (hold && dirty ? hold() : undefined), [hold, dirty]);
  // `repeat` lifts the guard and sends the blocked action again; sending the action alone is blocked once more.
  usePreventRemove(dirty && hold === null, ({ repeat }) => {
    if (left?.current || isLeavingForSignIn()) repeat();
    else confirmDiscard(repeat);
  });
}
