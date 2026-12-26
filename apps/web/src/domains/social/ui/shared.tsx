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

/** `failure` is the text of the last refusal; a press while a command runs is ignored. */
export function useSocialCommand(accountId: AccountId): { run: Run; busy: boolean; failure: string | null } {
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const running = useRef(false);
  const run: Run = async (action, input, command, refusal) => {
    if (running.current) return false;
    running.current = true;
    setBusy(true);
    setFailure(null);
    const result = await runWithPending(pendingKey(accountId, action), input, (operationId) =>
      command({ operationId, accountId }),
    );
    running.current = false;
    setBusy(false);
    if (!result.ok) setFailure(refusal?.(result.error) ?? tSocial('social.failed'));
    return result.ok;
  };
  return { run, busy, failure };
}
