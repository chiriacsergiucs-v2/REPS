// SCR-044 Client session (trainer; F-090, F-021, F-022, F-069; screens.md): one shared, confirmed session of a client,
// read only (BR-046: no set edit or delete control; no rest, timer or reminder value, AC-F048-03, AC-F056-02). Under each
// exercise, "Data trecută ({date}):" with the sets of the previous readable session of that exercise (D-353,
// selectComparisonSets, C-CH-12). The coaching slot is filled with the trainer-mode panel when F-022 or F-069 is on
// (RV2-016). The database decides what is readable (ADR-009); not readable and absent look alike (D-424), so both show
// the denied state with a link back to SCR-042. A denied publish clears the session from the screen (F-022 E1).
// 390 px single column; 1280 px two panes: sets left, notes and comments right (G-057).
import { BackButton } from './BackButton.tsx';
import { useCallback, useEffect, useState, type ReactElement } from 'react';
import { selectComparisonSets, SessionCoachingPanel, type ComparisonSets } from '../domains/coaching/index.ts';
import type { WorkoutSession } from '../domains/strength/index.ts';
import { t } from '@reps/i18n';
import type { Uuid } from '@reps/shared/ids';
import { civilDateAt, deviceZone } from '@reps/shared/time';
import { Button, LoadingState, readFailureText, useRefocus } from '../ui-kit/index.ts';
import { clientPath, ConnectionError, DeniedScreen, useTrainerConnection } from './ClientPage.tsx';
import { href } from './router.tsx';
import { ScreenTitle } from './ScreenTitle.tsx';
import { useOnlineStatus, useServices } from './services.tsx';
import { clientLabel, coachingSwitches, dayText, setText } from './trainer-shared.ts';

type Read =
  | { status: 'loading' }
  | { status: 'ready'; session: WorkoutSession; previous: ComparisonSets }
  | { status: 'denied' }
  | { status: 'error'; error: { readonly kind: string } };

export function ClientSession({
  relationshipId,
  sessionId,
}: {
  relationshipId: Uuid;
  sessionId: Uuid;
}): ReactElement | null {
  const { account, now, data } = useServices();
  const online = useOnlineStatus();
  const [conn, reload] = useTrainerConnection(relationshipId);
  const [read, setRead] = useState<Read>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const today = civilDateAt(now(), deviceZone());
  const switches = coachingSwitches();
  const back = href(clientPath(relationshipId));
  const clientId = conn.status === 'ready' ? conn.value.clientId : null;

  useEffect(() => {
    if (!clientId || !online) return;
    let live = true;
    void (async () => {
      const one = await data.strengthTrainer.getClientSession(sessionId);
      if (!live) return;
      if (!one.ok) {
        const { error } = one;
        // A refetch that fails keeps the session already shown, and with it the trainer's unsent text.
        setRead((prev) =>
          error.kind === 'not_found'
            ? { status: 'denied' }
            : prev.status === 'ready' && prev.session.id === sessionId
              ? prev
              : { status: 'error', error },
        );
        return;
      }
      // Task 782: the server returns, per exercise, only the previous comparable session and its sets, never the whole
      // history. The comparison list is best effort: without it no "Data trecută" line shows.
      const all = await data.strengthTrainer.listPreviousSessions(sessionId);
      if (!live) return;
      const readable = all.ok ? all.value : [];
      setRead({ status: 'ready', session: one.value, previous: selectComparisonSets(one.value, readable) });
    })();
    return () => {
      live = false;
    };
  }, [clientId, sessionId, online, attempt, data]);

  // A revocation seen on focus clears the session (BR-024): refetch with the connection.
  useRefocus(() => setAttempt((n) => n + 1));

  // F-022 E1: the session content is cleared; the panel keeps the composer text and announces the denial.
  const [cleared, setCleared] = useState(false);
  const onDenied = useCallback(() => setCleared(true), []);

  if (!account) return null;
  if (conn.status === 'missing') return <DeniedScreen backTo={href('/conexiuni')} />;
  if (conn.status === 'error') return <ConnectionError error={conn.error} onRetry={reload} />;
  if (conn.status !== 'ready' || (online && read.status === 'loading')) return <LoadingState rows={3} />;
  const label = clientLabel(conn.value);
  // Offline after the session was read: its data leaves the screen (ADR-011), the panel with the unsent note stays.
  if (!online && read.status !== 'ready') {
    return (
      <div className="screen">
        <BackButton parent={clientPath(relationshipId)} />
        <ScreenTitle>{label}</ScreenTitle>
        <p>{t('client.offline')}</p>
      </div>
    );
  }
  if (read.status === 'denied') return <DeniedScreen backTo={back} />;
  if (read.status === 'error') {
    return (
      <div className="screen">
        <BackButton parent={clientPath(relationshipId)} />
        <ScreenTitle>{label}</ScreenTitle>
        <p role="alert">{readFailureText(read.error)}</p>
        <Button variant="secondary" onPress={() => setAttempt((n) => n + 1)}>
          {t('action.retry')}
        </Button>
      </div>
    );
  }
  if (read.status !== 'ready') return null;
  const { session, previous } = read;
  const exercises = [...new Map(session.sets.map((s) => [s.exerciseId, s.exerciseName])).entries()];
  return (
    <div className="screen client">
      <BackButton parent={clientPath(relationshipId)} />
      <ScreenTitle>
        {online ? t('tsession.title', { label, date: dayText(session.sessionDate, today) }) : label}
      </ScreenTitle>
      {online ? null : <p>{t('client.offline')}</p>}
      <div className="client__session">
        <div className="client__pane">
          {(cleared || !online ? [] : exercises).map(([exerciseId, name]) => {
            const before = previous[exerciseId] ?? null;
            return (
              <section key={exerciseId} className="client__section">
                <h2>{name}</h2>
                <ol>
                  {session.sets
                    .filter((s) => s.exerciseId === exerciseId)
                    .map((s) => (
                      <li key={s.id}>{setText(s)}</li>
                    ))}
                </ol>
                {before ? (
                  <p>
                    {t('trainer.previousSession', { date: dayText(before.sessionDate, today) })}{' '}
                    {before.sets.map(setText).join(', ')}
                  </p>
                ) : null}
              </section>
            );
          })}
        </div>
        <div className="client__pane">
          <SessionCoachingPanel
            mode="trainer"
            data={data.coaching}
            accountId={account.id}
            sessionId={session.id}
            features={{ notes: switches.notes, comments: switches.comments }}
            sessionRevision={session.revision}
            clientAuthor={t('comment.authorTrainerView', { label, email: conn.value.clientEmail })}
            onDenied={onDenied}
            offline={!online}
          />
        </div>
      </div>
    </div>
  );
}
