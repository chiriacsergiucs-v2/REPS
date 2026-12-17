// The coaching slot of the athlete's own workout session, ready to mount (Task 743; SCR-022 on the web, F-022, F-069). It reads
// the account's connections from the server (C-CO-12) for the notes heading (RV3-032) and the comment audience (D-327), then
// renders `SessionCoaching` in client mode. The screen that shows a finished session (Task 746) mounts it with the session id
// and nothing else:
//   <AthleteSessionCoaching sessionId={session.id} />
// It renders nothing until the connections are read, and the signed-in account comes from the session provider. The database
// decides what is readable and writable (ADR-009); no copy of its own, every string is in SessionCoaching.
import { commentAudience } from '@ritm/domain-coaching';
import { consentData, type Connection } from '@ritm/domain-consent';
import type { Uuid } from '@ritm/shared/ids';
import { useEffect, useState } from 'react';
import { useAccount } from '../../session/session.tsx';
import { SessionCoaching, type CoachingFeatures } from './session-coaching.tsx';

export type AthleteSessionCoachingProps = {
  /** The id of the athlete's own workout session on screen. */
  sessionId: Uuid;
  /** Which of the two lists show; both when omitted. */
  features?: CoachingFeatures;
};

export function AthleteSessionCoaching({ sessionId, features }: AthleteSessionCoachingProps) {
  const account = useAccount();
  const [connections, setConnections] = useState<Connection[] | null>(null);
  useEffect(() => {
    let live = true;
    void consentData.listMyConnections().then((found) => {
      if (live) setConnections(found.ok ? found.value : []); // unread: no heading, only the client's own comments
    });
    return () => {
      live = false;
    };
  }, []);
  if (connections === null) return null;
  return (
    <SessionCoaching
      mode="client"
      accountId={account.id}
      sessionId={sessionId}
      {...(features ? { features } : {})}
      hasConnection={connections.some((c) => c.myPosition === 'client')}
      audience={commentAudience(connections)}
    />
  );
}
