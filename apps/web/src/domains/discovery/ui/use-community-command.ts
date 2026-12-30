// One community command at a time: the same input keeps its operation id until a definitive answer (BR-019).
import { useCallback, useRef, useState } from 'react';
import { pendingKey, runWithPending, type CommandName } from '@reps/backend';
import { tCommunity } from '@reps/i18n/screens-s2';
import type { CommunityCommandError } from '@reps/domain-discovery/data';
import { communityFailureKey } from '@reps/domain-discovery/model';
import type { AccountId, OperationId } from '@reps/shared/ids';
import type { Result } from '@reps/shared/result';

export function useCommunityCommand(accountId: AccountId | null) {
  const [running, setRunning] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const inFlight = useRef(false);
  /** Null when signed out or while another command runs. `action` names the control that shows the spinner. */
  const run = useCallback(
    async <T>(
      action: string,
      name: CommandName,
      input: object,
      send: (operationId: OperationId) => Promise<Result<T, CommunityCommandError>>,
    ): Promise<Result<T, CommunityCommandError> | null> => {
      if (!accountId || inFlight.current) return null;
      inFlight.current = true;
      setRunning(action);
      setFailure(null);
      const result = await runWithPending(pendingKey(accountId, name), input, send);
      inFlight.current = false;
      setRunning(null);
      if (!result.ok) setFailure(tCommunity(communityFailureKey(result.error.kind)));
      return result;
    },
    [accountId],
  );
  return { run, running, failure };
}
