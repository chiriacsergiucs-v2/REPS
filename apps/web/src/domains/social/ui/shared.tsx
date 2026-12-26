// Pieces the social screens share: the titled screen heading and one command at a time with its pending operation id
// (G-027: an unconfirmed command is retried under the same id).
import { useEffect, useRef, useState, type ReactElement } from 'react';
import { pendingKey, runWithPending } from '@reps/backend';
import { t } from '@reps/i18n';
import { tSocial } from '@reps/i18n/social';
import type { SocialCommandError, SocialCommandOpts } from '@reps/domain-social/data';
import type { AccountId } from '@reps/shared/ids';
import type { Result } from '@reps/shared/result';
import './social.css';

export function Title({ children }: { children: string }): ReactElement {
  useEffect(() => {
    document.title = `${children} · ${t('shell.wordmark')}`;
  }, [children]);
  return (
    <h1 tabIndex={-1} className="screen__title">
      {children}
    </h1>
  );
}

export type Run = (
  action: string,
  input: unknown,
  command: (opts: SocialCommandOpts) => Promise<Result<unknown, SocialCommandError>>,
  refusal?: (error: SocialCommandError) => string | null,
) => Promise<boolean>;

const failureText = (error: SocialCommandError): string => {
  if (error.kind === 'offline') return t('error.offlineWrite');
  if (error.kind === 'unconfirmed') return t('state.unconfirmed');
  return error.kind === 'unauthenticated' ? t('auth.expired') : tSocial('social.failed');
};

/**
 * `failure` is the text of the last refusal; a press while a command runs is ignored. `running` tells the pressed
 * control apart from the others. `onUnconfirmed` reloads: the command may have been applied.
 */
export function useSocialCommand(
  accountId: AccountId,
  onUnconfirmed?: () => void,
): { run: Run; busy: boolean; running: (action: string, input: unknown) => boolean; failure: string | null } {
  const [pending, setPending] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const running = useRef(false);
  const run: Run = async (action, input, command, refusal) => {
    if (running.current) return false;
    running.current = true;
    setPending(JSON.stringify([action, input]));
    setFailure(null);
    const result = await runWithPending(pendingKey(accountId, action), input, (operationId) =>
      command({ operationId, accountId }),
    );
    running.current = false;
    setPending(null);
    if (!result.ok) {
      setFailure(refusal?.(result.error) ?? failureText(result.error));
      if (result.error.kind === 'unconfirmed') onUnconfirmed?.();
    }
    return result.ok;
  };
  const isRunning = (action: string, input: unknown) => pending === JSON.stringify([action, input]);
  return { run, busy: pending !== null, running: isRunning, failure };
}
