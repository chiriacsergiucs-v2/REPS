// The coaching slot of the athlete's own workout session, ready to mount (Task 743; SCR-022 on the web, F-022, F-069). It reads
// the account's connections from the server (C-CO-12) for the notes heading (RV3-032) and the comment audience (D-327), then
// renders `SessionCoaching` in client mode. The screen that shows a finished session (Task 746) mounts it with the session id
// and nothing else:
//   <AthleteSessionCoaching sessionId={session.id} />
// It renders nothing until the connections are read, and the signed-in account comes from the session provider. When they
// cannot be read the audience is unknown: the comments stay listed, Add and Edit wait behind a Retry, none says "only you".
// The database decides what is readable and writable (ADR-009); no copy of its own.
import { commentAudience } from '@reps/domain-coaching';
import { consentData, type Connection } from '@reps/domain-consent';
import type { Uuid } from '@reps/shared/ids';
import { useCallback } from 'react';
import { useAccount } from '../../session/session.tsx';
import { SessionCoaching, type CoachingFeatures } from './session-coaching.tsx';
import { useLoad } from '../useLoad.ts';

export type AthleteSessionCoachingProps = {
  /** The id of the athlete's own workout session on screen. */
  sessionId: Uuid;
  /** Which of the two lists show; both when omitted. */
  features?: CoachingFeatures;
};

export function AthleteSessionCoaching({ sessionId, features }: AthleteSessionCoachingProps) {
  const account = useAccount();
  const [read, reload] = useLoad(useCallback(() => consentData.listMyConnections(), []));
  if (read.status === 'loading') return null;
  const unread = read.status === 'error';
  const connections: Connection[] = unread ? [] : read.value;
  return (
    <SessionCoaching
      mode="client"
      accountId={account.id}
      sessionId={sessionId}
      {...(features ? { features } : {})}
      hasConnection={connections.some((c) => c.myPosition === 'client')}
      audience={unread ? null : commentAudience(connections)}
      audienceError={unread ? read.error : undefined}
      onRetryAudience={reload}
    />
  );
}
