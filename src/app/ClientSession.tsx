// SCR-044 Client session (trainer; F-090, F-021, F-022, F-069; screens.md): one shared, confirmed session of a client,
// read only (BR-046: no set edit or delete control; no rest, timer or reminder value, AC-F048-03, AC-F056-02). Under each
// exercise, "Data trecută ({date}):" with the sets of the previous readable session of that exercise (D-353,
// selectComparisonSets, C-CH-12). The coaching slot is filled with the trainer-mode panel when F-022 or F-069 is on
// (RV2-016). The database decides what is readable (ADR-009); not readable and absent look alike (D-424), so both show
// the denied state with a link back to SCR-042. A denied publish clears the session from the screen (F-022 E1).
// 390 px single column; 1280 px two panes: sets left, notes and comments right (G-057).
import { useCallback, useEffect, useState, type ReactElement } from 'react';
import { selectComparisonSets, SessionCoachingPanel, type ComparisonSets } from '../domains/coaching/index.ts';
import type { WorkoutSession } from '../domains/strength/index.ts';
import { t } from '../platform/i18n/index.ts';
import type { Uuid } from '../shared/ids.ts';
import { civilDateAt } from '../shared/time.ts';
import { EmptyState, ErrorState, DeniedState, LoadingState } from '../ui-kit/index.ts';
import { BackButton } from './BackButton.tsx';
import { clientPath, useTrainerConnection } from './ClientPage.tsx';
import { NotFound } from './NotFound.tsx';
import { href } from './router.tsx';
import { ScreenTitle } from './ScreenTitle.tsx';
import { useOnlineStatus, useServices } from './services.tsx';
import './client.css';
import { clientLabel, coachingSwitches, dayText, deviceZone, setText } from './trainer-shared.ts';

type Read =
  | { status: 'loading' }
  | { status: 'ready'; session: WorkoutSession; previous: ComparisonSets }
  | { status: 'denied' }
  | { status: 'error' };

export function ClientSession({
  relationshipId,
  sessionId,
}: {
  relationshipId: Uuid;
  sessionId: Uuid;
}): ReactElement | null {
  const { account, now, data } = useServices();
  const online = useOnlineStatus();
  const [conn] = useTrainerConnection(relationshipId);
  const [read, setRead] = useState<Read>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const today = civilDateAt(now(), deviceZone());
  const switches = coachingSwitches();
  const backPath = clientPath(relationshipId);
  const back = href(backPath);
  const clientId = conn.status === 'ready' ? conn.value.clientId : null;

  useEffect(() => {
    if (!clientId || !online) return;
    let live = true;
    void Promise.all([
      data.strengthTrainer.getClientSession(sessionId),
      data.strengthTrainer.listClientSessions(clientId),
    ]).then(([one, all]) => {
      if (!live) return;
      if (!one.ok) {
        setRead(one.error.kind === 'not_found' ? { status: 'denied' } : { status: 'error' });
        return;
      }
      // The comparison list is best effort: without it no "Data trecută" line shows.
      const readable = all.ok ? all.value : [];
      setRead({ status: 'ready', session: one.value, previous: selectComparisonSets(one.value, readable) });
    });
    return () => {
      live = false;
    };
  }, [clientId, sessionId, online, attempt, data]);

  // A revocation seen on focus clears the session (BR-024): refetch with the connection.
  useEffect(() => {
    const onFocus = () => setAttempt((n) => n + 1);
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, []);

  // F-022 E1: the session content is cleared; the panel keeps the composer text and announces the denial.
  const [cleared, setCleared] = useState(false);
  const onDenied = useCallback(() => setCleared(true), []);

  if (!account) return null;
  if (conn.status === 'missing') return <NotFound />;
  if (conn.status !== 'ready' || (online && read.status === 'loading')) {
    return (
      <div className="screen client">
        <BackButton parent={backPath} />
        <LoadingState rows={1} variant="title" />
        <LoadingState rows={3} />
      </div>
    );
  }
  const label = clientLabel(conn.value);
  if (!online) {
    return (
      <div className="screen client">
        <BackButton parent={backPath} />
        <ScreenTitle>{label}</ScreenTitle>
        <EmptyState text={t('client.offline')} />
      </div>
    );
  }
  // Not readable and absent look alike (D-424): the denied state with its own link back to SCR-042.
  if (read.status === 'denied') {
    return (
      <div className="screen client">
        <ScreenTitle>{label}</ScreenTitle>
        <DeniedState backTo={back} />
      </div>
    );
  }
  if (read.status === 'error') {
    return (
      <div className="screen client">
        <BackButton parent={backPath} />
        <ScreenTitle>{label}</ScreenTitle>
        <ErrorState onRetry={() => setAttempt((n) => n + 1)} />
      </div>
    );
  }
  if (read.status !== 'ready') return null;
  const { session, previous } = read;
  const exercises = [...new Map(session.sets.map((s) => [s.exerciseId, s.exerciseName])).entries()];
  return (
    <div className="screen client">
      <BackButton parent={backPath} />
      <ScreenTitle>{t('tsession.title', { label, date: dayText(session.sessionDate, today) })}</ScreenTitle>
      <div className="client__session">
        <div className="client__pane">
          {(cleared ? [] : exercises).map(([exerciseId, name]) => {
            const before = previous[exerciseId] ?? null;
            return (
              <section key={exerciseId} className="client__section card">
                <h2>{name}</h2>
                <ol className="client__sets">
                  {session.sets
                    .filter((s) => s.exerciseId === exerciseId)
                    .map((s) => (
                      <li key={s.id}>{setText(s)}</li>
                    ))}
                </ol>
                {before ? (
                  <p className="client__previous">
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
          />
        </div>
      </div>
    </div>
  );
}
