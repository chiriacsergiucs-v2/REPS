// Pieces the cycle screens share: one command at a time with its pending operation id (G-027: an unconfirmed command is
// retried under the same id). The native counterpart of apps/web/src/domains/health/ui/shared.ts.
import type { HealthCommandError, HealthCommandOpts } from '@reps/domain-health';
import { t } from '@reps/i18n';
import { tHealth } from '@reps/i18n/health';
import type { AccountId } from '@reps/shared/ids';
import type { Result } from '@reps/shared/result';
import { useRef, useState } from 'react';
import { pendingKey, runWithPending } from '../../platform/journal.ts';

/** Successful commands so far: after one, an id still held is for an older state and is not sent again. */
let successes = 0;

export type Run = (
  action: string,
  input: unknown,
  command: (opts: HealthCommandOpts) => Promise<Result<unknown, HealthCommandError>>,
) => Promise<boolean>;

const failureText = (error: HealthCommandError): string => {
  if (error.kind === 'offline') return t('error.offlineWrite');
  if (error.kind === 'unconfirmed') return t('state.unconfirmed');
  if (error.kind === 'unauthenticated') return t('auth.expired');
  return tHealth(error.kind === 'stale_revision' ? 'health.stale' : 'health.failed');
};

/**
 * `failure` is the text of the last refusal; a press while a command runs is ignored. `onRefused` reloads: the data may
 * have changed (a stale base, a withdrawn consent, an unconfirmed command that was applied).
 */
export function useHealthCommand(
  accountId: AccountId,
  onRefused: () => void,
): { run: Run; running: string | null; failure: string | null } {
  const [running, setRunning] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const busy = useRef(false);
  const run: Run = async (action, input, command) => {
    if (busy.current) return false;
    busy.current = true;
    setRunning(action);
    setFailure(null);
    const result = await runWithPending(pendingKey(accountId, action), { input, successes }, (operationId) =>
      command({ operationId, accountId }),
    );
    busy.current = false;
    setRunning(null);
    if (!result.ok) {
      setFailure(failureText(result.error));
      if (result.error.kind !== 'offline') onRefused();
    }
    if (result.ok) successes += 1;
    return result.ok;
  };
  return { run, running, failure };
}
