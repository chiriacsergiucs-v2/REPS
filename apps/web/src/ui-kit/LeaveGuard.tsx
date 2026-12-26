// Route-leave guard (G-051; screens.md SCR-044 and SCR-043 "leaving with text"). A screen with an unsaved in-page draft
// registers a guard; the shell's router asks it before a navigation (a link, "Înapoi", the system Back) and lets the
// screen show its discard prompt first. The kit holds only the contract and the hook: the shell provides the registry
// (src/app/router.tsx), and a screen mounted without a provider has no guard (a harness, a unit test).
import { createContext, useCallback, useContext, useEffect, useRef } from 'react';

/** `dirty` is read at the moment of the navigation; `ask` shows the prompt and calls `proceed` once the person agrees. */
export type LeaveGuard = {
  dirty: () => boolean;
  ask: (proceed: () => void) => void;
  /** The screen stays mounted when only the date in the path steps, so such a step is not a leave. */
  staysOnDateStep?: boolean;
};

/** `register` returns the function that removes this guard again. Several forms on one screen each register one. */
export type LeaveGuardRegistry = { register: (guard: LeaveGuard) => () => void };

export const LeaveGuardContext = createContext<LeaveGuardRegistry | null>(null);

/**
 * Guards unsaved input while the screen is mounted: in-app navigation asks first (through the registry) and a reload or
 * a closed tab is asked about by the browser. `dirty` and `ask` are read through refs, so they may change freely.
 * The returned `release` lets a navigation through before the next render: call it right before leaving on purpose.
 */
export function useLeaveGuard(dirty: boolean, ask: (proceed: () => void) => void, staysOnDateStep = false): () => void {
  const registry = useContext(LeaveGuardContext);
  const latest = useRef({ dirty, ask });
  useEffect(() => {
    latest.current = { dirty, ask };
  });
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (latest.current.dirty) event.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, []);
  useEffect(() => {
    if (!registry) return;
    const guard: LeaveGuard = {
      dirty: () => latest.current.dirty,
      ask: (proceed) => latest.current.ask(proceed),
      staysOnDateStep,
    };
    return registry.register(guard);
  }, [registry, staysOnDateStep]);
  return useCallback(() => {
    latest.current = { ...latest.current, dirty: false };
  }, []);
}
