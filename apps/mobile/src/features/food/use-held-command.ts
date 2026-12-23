// The held-command save cycle of the personal-food and serving forms (ADR-010): one operation id per intended save, a
// second press while one is in flight does nothing, and an unconfirmed answer keeps the input so Retry resends the same id
// and payload. Unlike `useSave` and the repeat screen, an `unauthenticated` answer drops the held input.
import { t, type MessageKey } from '@reps/i18n';
import type { OperationId } from '@reps/shared/ids';
import type { Result } from '@reps/shared/result';
import { useRef, useState } from 'react';
import { runWithPending, type CommandError } from '../../platform/journal.ts';
import type { Note } from './forms.ts';

export function useHeldCommand<I, E extends { kind: string }>(command: {
  key: string;
  send: (input: I, operationId: OperationId) => Promise<Result<unknown, CommandError<E>>>;
  failMessage: (error: CommandError<E>) => MessageKey;
  savedKey: MessageKey;
  onSaved: () => void;
}) {
  const [message, setMessage] = useState<Note | null>(null);
  const [busy, setBusy] = useState(false);
  const [unconfirmed, setUnconfirmed] = useState(false);
  const inFlight = useRef(false);
  const held = useRef<I | null>(null);

  const send = async (input: I): Promise<void> => {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setMessage(null);
    const done = await runWithPending(command.key, input, (operationId) => command.send(input, operationId));
    inFlight.current = false;
    setBusy(false);
    if (!done.ok) {
      if (done.error.kind === 'unconfirmed') {
        setUnconfirmed(true);
        return setMessage({ tone: 'error', text: t('food.form.unconfirmed') });
      }
      // A retry refused offline sent nothing: the first send is still unanswered, so its input stays held.
      if (done.error.kind !== 'offline' || !unconfirmed) {
        held.current = null;
        setUnconfirmed(false);
      }
      return setMessage({ tone: 'error', text: t(command.failMessage(done.error)) });
    }
    held.current = null;
    setUnconfirmed(false);
    setMessage({ tone: 'ok', text: t(command.savedKey) });
    command.onSaved();
  };

  /** Resends the unconfirmed input; else sends what `make` returns (null: the form refused it). */
  const submit = (make: () => I | null): void => {
    if (unconfirmed && held.current) return void send(held.current);
    const input = make();
    if (input === null) return;
    held.current = input;
    void send(input);
  };

  return { message, setMessage, busy, unconfirmed, submit };
}
