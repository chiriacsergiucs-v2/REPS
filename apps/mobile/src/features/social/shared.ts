// Pieces the social screens share (web: domains/social/ui/shared.tsx): one command at a time with its pending operation
// id (G-027: an unconfirmed command is retried under the same id), and the way back.
import type { SocialCommandError, SocialCommandOpts } from '@reps/domain-social';
import { t } from '@reps/i18n';
import { tSocial } from '@reps/i18n/social';
import type { AccountId } from '@reps/shared/ids';
import type { Result } from '@reps/shared/result';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { pendingKey, runWithPending } from '../../platform/journal.ts';
import { FRIENDS_HREF } from '../routes.ts';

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
 * `failure` is the text of the last refusal; a press while a command runs is ignored. `onUnconfirmed` reloads: the
 * command may have been applied.
 */
export function useSocialCommand(
  accountId: AccountId,
  onUnconfirmed?: () => void,
): { run: Run; busy: boolean; failure: string | null } {
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const flying = useRef(false);
  const run: Run = async (action, input, command, refusal) => {
    if (flying.current) return false;
    flying.current = true;
    setBusy(true);
    setFailure(null);
    const result = await runWithPending(pendingKey(accountId, action), input, (operationId) =>
      command({ operationId, accountId }),
    );
    flying.current = false;
    setBusy(false);
    if (!result.ok) {
      setFailure(refusal?.(result.error) ?? failureText(result.error));
      if (result.error.kind === 'unconfirmed') onUnconfirmed?.();
    }
    return result.ok;
  };
  return { run, busy, failure };
}

/** Back from a friend request or a group: to the list the person came from, else the list itself. */
export const toFriends = () => (router.canGoBack() ? router.back() : router.replace(FRIENDS_HREF));
