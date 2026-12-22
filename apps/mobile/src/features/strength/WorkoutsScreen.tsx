// The native workouts screen (F-018 Workout logging, F-019 Workout draft recovery; web: SCR-020 and the start card of
// SCR-010): start or continue the one workout draft on this device, the unconfirmed-draft card, and the history of confirmed
// sessions, newest first. The draft is read back from the native device store at every launch, so a workout survives closing
// the app (ADR-010). An unconfirmed finish is retried once at launch with its stored operation id (D-426, BR-019). A second
// start while a draft exists asks to continue or discard it (D-315).
import { t } from '@reps/i18n';
import { tActivity } from '@reps/i18n/activity';
import { sessionExerciseNames, strengthData, type WorkoutDraft, type WorkoutSession } from '@reps/domain-strength';
import { AppText, Button, ListRow, Screen, StatusBanner } from '@reps/ui-native';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Alert } from 'react-native';
import { FEATURE_F_018, FEATURE_F_108 } from '../overview/feature-constants.ts';
import { SCHEDULE_HREF } from '../routes.ts';
import { useJournalContext } from '../journal-context.ts';
import { useRefocus } from '../use-refocus.ts';
import { strengthRoutes } from '../routes.ts';
import { setsText, shortDate } from './shared.ts';

type DraftState = WorkoutDraft | null | 'loading' | 'unreadable';
const PAGE = 20;

export function WorkoutsScreen() {
  const { accountId, online, now, zone, today } = useJournalContext();
  const [draft, setDraft] = useState<DraftState>('loading');
  const [sessions, setSessions] = useState<WorkoutSession[] | 'loading' | 'failed'>('loading');
  const [shown, setShown] = useState(PAGE);
  // Task 782: the read asks for the shown page and one more session, which tells whether "more" shows.
  const readSize = useRef(PAGE + 1);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (accountId === null) return;
    let live = true;
    const loadSessions = () =>
      strengthData
        .listSessions(null, null, readSize.current)
        .then((r) => live && setSessions(r.ok ? r.value : 'failed'));
    void strengthData.loadDraft(accountId).then(async (r) => {
      if (!live) return;
      const found = r.ok ? r.value : null;
      setDraft(r.ok ? found : 'unreadable');
      if (found && found.status === 'unconfirmed' && online) {
        const outcome = await strengthData.finishDraft(found, { now: now(), online });
        if (!live) return;
        if (outcome.kind === 'finished' || outcome.kind === 'already_confirmed') {
          setDraft(null);
          await loadSessions();
        } else if (outcome.kind === 'unauthenticated') strengthRoutes.signIn();
        else if (outcome.kind === 'rejected') {
          setDraft(outcome.draft);
          if (outcome.error.kind === 'consent_required') setMessage(t('consent.required'));
        }
      }
    });
    void loadSessions();
    return () => {
      live = false;
    };
    // Runs once per screen: a launch retry, not a retry on every connectivity change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accountId]);

  // The tab stays mounted under the active workout: back from it (finished, discarded or started), read the draft and
  // the sessions again, without the launch retry above (Task 778).
  const [refocus, setRefocus] = useState(0);
  useRefocus(() => setRefocus((n) => n + 1));
  useEffect(() => {
    if (refocus === 0 || accountId === null) return;
    let live = true;
    void strengthData.loadDraft(accountId).then((r) => live && setDraft(r.ok ? r.value : 'unreadable'));
    void strengthData
      .listSessions(null, null, readSize.current)
      .then((r) => live && setSessions(r.ok ? r.value : 'failed'));
    return () => {
      live = false;
    };
  }, [refocus, accountId]);

  if (accountId === null) return null;

  const discardOther = async (other: WorkoutDraft) => {
    const done = await strengthData.discardDraft(other);
    if (!done.ok) return setMessage(t('active.unconfirmedNoDiscard'));
    setDraft(null);
  };

  const showMore = async () => {
    readSize.current = shown + PAGE + 1;
    const found = await strengthData.listSessions(null, null, readSize.current);
    setSessions(found.ok ? found.value : 'failed');
    setShown((n) => n + PAGE);
  };

  const start = async () => {
    setMessage(null);
    const started = await strengthData.startDraft({ accountId, now: now(), zone });
    if (started.ok) return strengthRoutes.active();
    if (started.error.kind === 'session_active') {
      const other = started.error.draft;
      Alert.alert(t('resume.title'), t('resume.body'), [
        ...(other.status === 'unconfirmed'
          ? []
          : [{ text: t('active.discard'), style: 'destructive' as const, onPress: () => void discardOther(other) }]),
        { text: t('journal.resumeWorkout'), onPress: () => strengthRoutes.active() },
      ]);
      return;
    }
    setMessage(
      started.error.kind === 'unreadable'
        ? t('workouts.draftUnreadable')
        : started.error.kind === 'id_unavailable'
          ? t('error.generic')
          : t('active.storageUnavailable'),
    );
  };

  const retry = async (frozen: WorkoutDraft) => {
    setMessage(null);
    setBusy(true);
    const outcome = await strengthData.finishDraft(frozen, { now: now(), online });
    setBusy(false);
    switch (outcome.kind) {
      case 'finished':
      case 'already_confirmed':
        setDraft(null);
        return void strengthData
          .listSessions(null, null, readSize.current)
          .then((r) => setSessions(r.ok ? r.value : 'failed'));
      case 'unconfirmed':
        setDraft(outcome.draft);
        return setMessage(t('active.unconfirmed'));
      case 'unauthenticated':
        // SM-3 row 18 (D-486): the draft stays frozen with its operation id; the person signs in again.
        setDraft(outcome.draft);
        return strengthRoutes.signIn();
      case 'offline':
        return setMessage(t('active.offlineFinish'));
      case 'rejected':
        setDraft(outcome.draft);
        return setMessage(t(outcome.error.kind === 'consent_required' ? 'consent.required' : 'active.rejected'));
      case 'storage_unavailable':
        return setMessage(t('active.storageFailed'));
    }
  };

  const current = typeof draft === 'object' ? draft : null;
  return (
    <Screen scroll>
      <AppText variant="title">{t('workouts.title')}</AppText>
      {draft === 'loading' ? <AppText color="muted">{t('state.loading')}</AppText> : null}
      {draft === 'unreadable' ? <StatusBanner tone="error" message={t('workouts.draftUnreadable')} /> : null}
      {current && current.status === 'unconfirmed' ? (
        <>
          <StatusBanner message={t('workouts.unconfirmedCard')} />
          <AppText>{t('workouts.unconfirmedStartBlocked')}</AppText>
          <Button label={t('action.retry')} disabled={busy} onPress={() => void retry(current)} />
        </>
      ) : current ? (
        <Button label={t('journal.resumeWorkout')} onPress={() => strengthRoutes.active()} />
      ) : draft === null ? (
        <Button label={t('journal.startWorkout')} onPress={() => void start()} />
      ) : null}
      {message ? <StatusBanner tone="error" message={message} /> : null}
      <Button variant="secondary" label={t('workouts.calendar')} onPress={() => strengthRoutes.calendar()} />
      <Button variant="secondary" label={tActivity('activity.link')} onPress={strengthRoutes.activity} />
      {FEATURE_F_018 && FEATURE_F_108 ? (
        <Button variant="secondary" label={t('schedule.title')} onPress={() => router.push(SCHEDULE_HREF)} />
      ) : null}
      <AppText variant="body">{t('workouts.history')}</AppText>
      {sessions === 'loading' ? <AppText color="muted">{t('state.loading')}</AppText> : null}
      {sessions === 'failed' ? <StatusBanner tone="error" message={t('error.generic')} /> : null}
      {Array.isArray(sessions) && sessions.length === 0 ? <AppText color="muted">{t('workouts.empty')}</AppText> : null}
      {Array.isArray(sessions)
        ? sessions
            .slice(0, shown)
            .map((s) => (
              <ListRow
                key={s.id}
                title={shortDate(s.sessionDate, today)}
                onPress={() => strengthRoutes.session(s.id)}
                subtitle={[sessionExerciseNames(s.sets), setsText(s.sets.length)].join(' · ')}
              />
            ))
        : null}
      {Array.isArray(sessions) && sessions.length > shown ? (
        <Button variant="secondary" label={t('workouts.loadMore')} onPress={() => void showMore()} />
      ) : null}
    </Screen>
  );
}
