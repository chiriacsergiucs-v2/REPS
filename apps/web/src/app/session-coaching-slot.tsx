// The coaching section of the client's own session (SCR-022), which production's strength route puts on the screen.
import { useEffect, useState, type ReactElement } from 'react';
import { commentAudience } from '@reps/domain-coaching';
import type { Uuid } from '@reps/shared/ids';
import { SessionCoachingPanel } from '../domains/coaching/widgets.ts';
import type { Connection } from '../domains/consent/index.ts';
import { useServices } from './services.tsx';
import { coachingSwitches } from './trainer-shared.ts';

/**
 * The coaching slot of SCR-022 (the client's own session; F-022, F-069, RV2-016): the trainers' notes and her comments,
 * with the comment audience from the server-confirmed connections (D-327). Null when neither feature is on.
 */
export function SessionCoachingSlot({ sessionId }: { sessionId: Uuid }): ReactElement | null {
  const { account, data } = useServices();
  const [read, setRead] = useState<Awaited<ReturnType<typeof data.consent.listMyConnections>> | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    void data.consent.listMyConnections().then((found) => {
      if (live) setRead(found);
    });
    return () => {
      live = false;
    };
  }, [data.consent, attempt]);
  const switches = coachingSwitches();
  if (!account || read === null || !__FEATURE_F_020__) return null;
  const connections: Connection[] = read.ok ? read.value : [];
  return (
    <SessionCoachingPanel
      mode="client"
      data={data.coaching}
      accountId={account.id}
      sessionId={sessionId}
      features={{ notes: switches.notes, comments: switches.comments }}
      hasConnection={connections.some((c) => c.myPosition === 'client')}
      audience={read.ok ? commentAudience(connections) : null}
      audienceError={read.ok ? undefined : read.error}
      onRetryAudience={() => setAttempt((n) => n + 1)}
    />
  );
}
