// The save cycle of a food form (SM-4 Editing → Saving → Saved; BR-019, D-317, D-345, RV3-005). One operation id per
// intended save, kept in the per-tab pending store (platform/commands) until a definitive answer; an unconfirmed save keeps the form
// read-only and offers Retry with the same id and payload; offline sends nothing and keeps the values.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { SaveState } from '../../../ui-kit/index.ts';
import { runWithPending, type CommandError } from '@reps/backend';
import type { OperationId } from '@reps/shared/ids';
import type { Result } from '@reps/shared/result';
import type { FoodEntry, FoodError } from '@reps/domain-food/model';
import { commandMessage } from './shared.ts';

type Send<T> = (operationId: OperationId) => Promise<Result<T, CommandError<FoodError>>>;

/** The intended action: its pending-store key and its payload (G-027); the same intent resends the same id. */
export interface SaveIntent {
  key: string;
  payload: unknown;
}

export interface SaveCycle<T> {
  state: SaveState;
  /** True while saving or unconfirmed: the inputs are read-only (screens.md › Unconfirmed writes). */
  locked: boolean;
  /** Set when the server answered stale_revision (BR-020): the current record for CMP-024. */
  conflict: FoodEntry | null;
  /** Starts a new intended save, or retries the pending one with its id and payload. */
  save(send: Send<T>, intent: SaveIntent): void;
  clearConflict(): void;
}

export function useSave<T>(onSaved: (value: T) => void): SaveCycle<T> {
  const [state, setState] = useState<SaveState>({ kind: 'idle' });
  const [conflict, setConflict] = useState<FoodEntry | null>(null);
  const pending = useRef<{ intent: SaveIntent; send: Send<T> } | null>(null);
  const live = useRef(true);
  const saved = useRef(onSaved);
  const retry = useRef<() => void>(() => undefined);
  useEffect(() => {
    saved.current = onSaved;
  }, [onSaved]);
  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
    };
  }, []);

  const attempt = useCallback(async () => {
    const op = pending.current;
    if (!op) return;
    setState({ kind: 'saving' });
    const result = await runWithPending(op.intent.key, op.intent.payload, op.send);
    if (!live.current) return;
    if (result.ok) {
      pending.current = null;
      setState({ kind: 'idle' });
      saved.current(result.value);
      return;
    }
    const error = result.error;
    if (error.kind === 'unconfirmed') {
      setState({ kind: 'unconfirmed', retry: () => retry.current() });
      return;
    }
    // unauthenticated keeps the pending command for the next sign-in (C-PL-04, T-221); every other answer is definitive.
    if (error.kind !== 'unauthenticated') pending.current = null;
    if (error.kind === 'stale_revision') {
      // CMP-024 carries the message; the status line stays quiet (SaveState 'conflict').
      setConflict(error.current);
      setState({ kind: 'conflict' });
      return;
    }
    setState({ kind: 'error', messageKey: commandMessage(error) });
  }, []);

  useEffect(() => {
    retry.current = () => void attempt();
  }, [attempt]);

  const save = useCallback(
    (send: Send<T>, intent: SaveIntent) => {
      // Always the intent on screen: after an unauthenticated answer the user may have edited the form, and the old
      // payload must not be resent (Task 773). The pending store still resends the held id for an unchanged payload.
      pending.current = { intent, send };
      void attempt();
    },
    [attempt],
  );

  return {
    state,
    locked: state.kind === 'saving' || state.kind === 'unconfirmed',
    conflict,
    save,
    clearConflict: () => setConflict(null),
  };
}
