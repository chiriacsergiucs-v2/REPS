// One command of a trainer food template screen: a single flight at a time, one operation id per intent kept while the
// answer is unknown (ADR-010), and the outcome as text.
import { useRef, useState } from 'react';
import { pendingKey, runWithPending, type CommandError, type CommandName } from '@reps/backend';
import type { FoodTemplateError } from '@reps/domain-food';
import { t } from '@reps/i18n';
import { baseCommandMessage } from '@reps/i18n/command-message';
import { tS4 } from '@reps/i18n/screens-s4';
import type { AccountId, OperationId } from '@reps/shared/ids';
import type { Result } from '@reps/shared/result';

export type Message = { tone: 'ok' | 'error'; text: string };

function errorText(error: CommandError<FoodTemplateError>): string {
  const base = baseCommandMessage(error, 'state.unconfirmed');
  if (base) return t(base);
  if (error.kind === 'not_found') return tS4('templates.gone');
  if (error.kind === 'stale_revision') return tS4('templates.stale');
  if (error.kind === 'invalid') return t('food.personal.invalid');
  return t('error.generic');
}

export function useTemplateCommand(accountId: AccountId) {
  const inFlight = useRef(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<Message | null>(null);
  const run = async <T>(
    name: CommandName,
    key: string,
    input: unknown,
    send: (operationId: OperationId) => Promise<Result<T, CommandError<FoodTemplateError>>>,
    okText: string,
    /** The row on screen is no longer the stored one (changed or gone): read the list again. */
    onOutdated?: () => void,
  ): Promise<boolean> => {
    if (inFlight.current) return false;
    inFlight.current = true;
    setBusy(true);
    setMessage(null);
    const done = await runWithPending(pendingKey(accountId, name, key), input, send);
    inFlight.current = false;
    setBusy(false);
    if (!done.ok && (done.error.kind === 'stale_revision' || done.error.kind === 'not_found')) onOutdated?.();
    setMessage(done.ok ? { tone: 'ok', text: okText } : { tone: 'error', text: errorText(done.error) });
    return done.ok;
  };
  return { busy, message, setMessage, run };
}
