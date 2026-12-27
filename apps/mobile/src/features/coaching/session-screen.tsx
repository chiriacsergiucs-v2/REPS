// A trainer's view of one client session (SCR-044, F-090, F-021, F-022, F-069; native), read only (BR-046: no set edit or
// delete). Under each exercise, "Data trecută ({date}):" with the sets of the previous readable session of that exercise
// (D-353, selectComparisonSets). Below: the trainer's notes with a composer and the client's comments. The database decides
// what is readable (ADR-009); not readable and absent look alike (D-424), so both show the denied state with a way back. A
// denied publish clears the session from the screen (F-022 E1).
import { selectComparisonSets, type ComparisonSets } from '@reps/domain-coaching';
import { strengthTrainerReads, type WorkoutSession } from '@reps/domain-strength';
import { t } from '@reps/i18n';
import { parseUuid, type Uuid } from '@reps/shared/ids';
import { AppText, BackControl, OfflineBanner, Screen, StatusBanner } from '@reps/ui-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useOnline } from '../../platform/network.ts';
import { LoadingLine, Section, useAccountGuard } from '../ui.tsx';
import { endsAccess } from '../use-foreground.ts';
import { useRefocus } from '../use-refocus.ts';
import { clientLabel, dayText, setText, todayHere } from './format.ts';
import { SessionCoaching } from './session-coaching.tsx';
import { useTrainerConnection } from './use-trainer-connection.ts';
import { RetryBlock } from '../RetryBlock.tsx';

type Read =
  | { status: 'loading' }
  | { status: 'ready'; session: WorkoutSession; previous: ComparisonSets }
  | { status: 'denied' }
  | { status: 'error'; error: { readonly kind: string } };

export function ClientSessionScreen() {
  const guard = useAccountGuard();
  const params = useLocalSearchParams<{ relationshipId: string; sessionId: string }>();
  // A deep link with a malformed id is the denied state, not an endless Retry (as the sibling routes parse first).
  const parsedRelationship = parseUuid(params.relationshipId ?? '');
  const parsedSession = parseUuid(params.sessionId ?? '');
  const idsValid = parsedRelationship.ok && parsedSession.ok;
  const relationshipId = (parsedRelationship.ok ? parsedRelationship.value : '') as Uuid;
  const sessionId = (parsedSession.ok ? parsedSession.value : '') as Uuid;
  const router = useRouter();
  const online = useOnline();
  const [conn, reloadConnection] = useTrainerConnection(relationshipId);
  const [read, setRead] = useState<Read>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [cleared, setCleared] = useState(false);
  const clientId = conn.status === 'ready' ? conn.value.clientId : null;
  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  // A revocation seen on focus, or on the return from the background, clears the session (BR-024). The second read is
  // quiet: a passing failure keeps the session, and with it a note being typed.
  const quiet = useRef(false);
  useRefocus((background) => {
    quiet.current = background;
    reload();
  });
  const onDenied = useCallback(() => setCleared(true), []);

  useEffect(() => {
    if (!idsValid || !clientId || !online) return;
    let live = true;
    const background = quiet.current;
    quiet.current = false;
    void (async () => {
      const one = await strengthTrainerReads.getClientSession(sessionId);
      if (!live) return;
      if (!one.ok) {
        const { error } = one;
        const next: Read = error.kind === 'not_found' ? { status: 'denied' } : { status: 'error', error };
        const keeps = background && !endsAccess(error);
        setRead((prev) => (keeps && prev.status === 'ready' && prev.session.id === sessionId ? prev : next));
        return;
      }
      // Task 782: the server returns, per exercise, only the previous comparable session and its sets, never the whole
      // history. The comparison list is best effort: without it no "Data trecută" line shows.
      const all = await strengthTrainerReads.listPreviousSessions(sessionId);
      if (!live) return;
      const readable = all.ok ? all.value : [];
      const previous = selectComparisonSets(one.value, readable);
      const keeps = background && !all.ok && !endsAccess(all.error);
      setRead((prev) => ({
        status: 'ready',
        session: one.value,
        previous: keeps && prev.status === 'ready' && prev.session.id === sessionId ? prev.previous : previous,
      }));
    })();
    return () => {
      live = false;
    };
  }, [idsValid, clientId, sessionId, online, attempt]);

  if ('redirect' in guard) return guard.redirect;
  const back = <BackControl label={t('action.back')} onPress={() => router.back()} />;
  if (!idsValid || conn.status === 'missing') {
    return (
      <Screen scroll>
        {back}
        <StatusBanner tone="error" message={t('error.denied')} />
      </Screen>
    );
  }
  if (conn.status === 'error') {
    // A failed connection read offers Retry and Back, as the client screens do (Task 780).
    return (
      <Screen scroll>
        {back}
        <RetryBlock onRetry={reloadConnection} error={conn.error} />
      </Screen>
    );
  }
  if (conn.status !== 'ready' || (online && read.status === 'loading')) {
    return (
      <Screen scroll>
        {back}
        <LoadingLine />
      </Screen>
    );
  }
  const label = clientLabel(conn.value);
  if (!online) {
    return (
      <Screen scroll>
        {back}
        <OfflineBanner message={t('banner.offline')} />
        <AppText accessibilityRole="header" variant="title">
          {label}
        </AppText>
        <AppText>{t('client.offline')}</AppText>
      </Screen>
    );
  }
  if (read.status === 'denied') {
    return (
      <Screen scroll>
        {back}
        <StatusBanner tone="error" message={t('error.denied')} />
      </Screen>
    );
  }
  if (read.status === 'error') {
    return (
      <Screen scroll>
        {back}
        <RetryBlock onRetry={reload} error={read.error} />
      </Screen>
    );
  }
  if (read.status !== 'ready') return null;
  const { session, previous } = read;
  const today = todayHere();
  const exercises = [...new Map(session.sets.map((s) => [s.exerciseId, s.exerciseName])).entries()];
  return (
    <Screen scroll>
      <AppText accessibilityRole="header" variant="title">
        {t('tsession.title', { label, date: dayText(session.sessionDate, today) })}
      </AppText>
      {(cleared ? [] : exercises).map(([exerciseId, name]) => {
        const before = previous[exerciseId] ?? null;
        return (
          <Section key={exerciseId} title={name}>
            {session.sets
              .filter((s) => s.exerciseId === exerciseId)
              .map((s) => (
                <AppText key={s.id}>{setText(s)}</AppText>
              ))}
            {before ? (
              <AppText variant="caption" color="muted">
                {[
                  t('trainer.previousSession', { date: dayText(before.sessionDate, today) }),
                  before.sets.map(setText).join(', '),
                ].join(' ')}
              </AppText>
            ) : null}
          </Section>
        );
      })}
      <SessionCoaching
        mode="trainer"
        accountId={guard.accountId}
        sessionId={session.id}
        sessionRevision={session.revision}
        clientAuthor={t('comment.authorTrainerView', { label, email: conn.value.clientEmail })}
        onDenied={onDenied}
      />
    </Screen>
  );
}
