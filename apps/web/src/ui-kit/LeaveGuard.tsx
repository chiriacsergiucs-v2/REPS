// Route-leave guard (G-051; screens.md SCR-044 and SCR-043 "leaving with text"). A screen with an unsaved in-page draft
// registers a guard; the shell's router asks it before a navigation (a link, "Înapoi", the system Back) and lets the
// screen show its discard prompt first. The kit holds only the contract and the hook: the shell provides the registry
// (src/app/router.tsx), and a screen mounted without a provider has no guard (a harness, a unit test).
import { createContext, useContext, useEffect, useRef } from 'react';

/** `dirty` is read at the moment of the navigation; `ask` shows the prompt and calls `proceed` once the person agrees. */
export type LeaveGuard = { dirty: () => boolean; ask: (proceed: () => void) => void };

/** `register` returns the function that removes this guard again; it removes nothing if another guard replaced it. */
export type LeaveGuardRegistry = { register: (guard: LeaveGuard) => () => void };

export const LeaveGuardContext = createContext<LeaveGuardRegistry | null>(null);

/** Registers a guard while the screen is mounted; `dirty` and `ask` are read through refs, so they may change freely. */
export function useLeaveGuard(dirty: boolean, ask: (proceed: () => void) => void): void {
  const registry = useContext(LeaveGuardContext);
  const latest = useRef({ dirty, ask });
  useEffect(() => {
    latest.current = { dirty, ask };
  });
  useEffect(() => {
    if (!registry) return;
    const guard: LeaveGuard = {
      dirty: () => latest.current.dirty,
      ask: (proceed) => latest.current.ask(proceed),
    };
    return registry.register(guard);
  }, [registry]);
}
