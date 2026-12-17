// The save cycle of a native food form (SM-4 Editing → Saving → Saved; BR-019, D-317, D-345). One operation id per intended
// save, kept by `runPending` until a definitive answer; an unconfirmed save locks the form and Retry resends the same id and
// payload; offline sends nothing and keeps the values (online-first, ADR-010).
import type { MessageKey } from '@ritm/i18n';
import type { OperationId } from '@ritm/shared/ids';
import type { Result } from '@ritm/shared/result';
import type { FoodEntry, FoodError } from '@ritm/domain-food';
import { useCallback, useEffect, useRef, useState } from 'react';
import { runWithPending, type CommandError } from '../../platform/journal.ts';
import { commandMessage } from './shared.ts';

type Send<T> = (operationId: OperationId) => Promise<Result<T, CommandError<FoodError>>>;
export type SaveState =
  { kind: 'idle' } | { kind: 'saving' } | { kind: 'unconfirmed' } | { kind: 'error'; messageKey: MessageKey };

export function useSave<T>(onSaved: (value: T) => void) {
  const [state, setState] = useState<SaveState>({ kind: 'idle' });
  // Set when the server answered stale_revision (BR-020): the current record, for the conflict choice (Task 745).
  const [conflict, setConflict] = useState<FoodEntry | null>(null);
  const pending = useRef<{ key: string; payload: unknown; send: Send<T> } | null>(null);
  const live = useRef(true);
  const saved = useRef(onSaved);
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
    const result = await runWithPending(op.key, op.payload, op.send);
    if (!live.current) return;
    if (result.ok) {
      pending.current = null;
      setState({ kind: 'idle' });
      saved.current(result.value);
      return;
    }
    if (result.error.kind === 'unconfirmed') return setState({ kind: 'unconfirmed' });
    // unauthenticated keeps the pending command for the next sign-in; every other answer is definitive.
    if (result.error.kind !== 'unauthenticated') pending.current = null;
    if (result.error.kind === 'stale_revision') {
      const current = (result.error as { current?: unknown }).current;
      if (current) setConflict(current as FoodEntry);
    }
    setState({ kind: 'error', messageKey: commandMessage(result.error as CommandError<FoodError>) });
  }, []);

  const save = useCallback(
    (send: Send<T>, key: string, payload: unknown) => {
      // A new press sends what the form shows now; runWithPending mints a new id when the payload changed.
      pending.current = { key, payload, send };
      void attempt();
    },
    [attempt],
  );
  return {
    state,
    locked: state.kind === 'saving' || state.kind === 'unconfirmed',
    conflict,
    clearConflict: () => setConflict(null),
    save,
    retry: () => void attempt(),
  };
}
