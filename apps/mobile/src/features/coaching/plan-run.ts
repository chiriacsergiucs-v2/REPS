// One command of a plan screen (web: coaching/ui/plan-run.ts): a single flight at a time, one operation id per intent
// kept while the answer is unknown (ADR-010), and the outcome as text.
import type { PlanError } from '@reps/domain-coaching';
import { t } from '@reps/i18n';
import { baseCommandMessage } from '@reps/i18n/command-message';
import { tS4 } from '@reps/i18n/screens-s4';
import type { AccountId, OperationId } from '@reps/shared/ids';
import type { Result } from '@reps/shared/result';
import { useRef, useState } from 'react';
import { pendingKey, runWithPending, type CommandError, type CommandName } from '../../platform/journal.ts';

export type PlanMessage = { tone: 'info' | 'error'; text: string };

function planErrorText(error: CommandError<PlanError>): string {
  const base = baseCommandMessage(error, 'state.unconfirmed');
  if (base) return t(base);
  if (error.kind === 'not_found') return tS4('plans.gone');
  if (error.kind === 'stale_revision') return tS4('plans.stale');
  if (error.kind === 'invalid') return tS4('plans.invalid');
  return t('error.generic');
}

export function usePlanCommand(accountId: AccountId) {
  const inFlight = useRef(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<PlanMessage | null>(null);
  const run = async <T>(
    name: CommandName,
    key: string,
    input: unknown,
    send: (operationId: OperationId) => Promise<Result<T, CommandError<PlanError>>>,
    okText: string,
    /** The row on screen is no longer the stored one (changed or gone): read the list again. */
    onOutdated?: () => void,
    /** The caller's own words for a refusal; undefined keeps the plan screens' text. */
    errorText?: (error: CommandError<PlanError>) => string | undefined,
  ): Promise<boolean> => {
    if (inFlight.current) return false;
    inFlight.current = true;
    setBusy(true);
    setMessage(null);
    const done = await runWithPending(pendingKey(accountId, name, key), input, send);
    inFlight.current = false;
    setBusy(false);
    if (!done.ok && (done.error.kind === 'stale_revision' || done.error.kind === 'not_found')) onOutdated?.();
    setMessage(
      done.ok
        ? { tone: 'info', text: okText }
        : { tone: 'error', text: errorText?.(done.error) ?? planErrorText(done.error) },
    );
    return done.ok;
  };
  return { busy, message, setMessage, run };
}
