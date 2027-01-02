// The native workouts screen (F-018 Workout logging, F-019 Workout draft recovery; web: SCR-020 and the start card of
// SCR-010): start or continue the one workout draft on this device, the unconfirmed-draft card, and the history of confirmed
// sessions, newest first. The draft is read back from the native device store at every launch, so a workout survives closing
// the app (ADR-010). An unconfirmed finish is retried once at launch with its stored operation id (D-426, BR-019). A second
// start while a draft exists asks to continue or discard it (D-315).
import { tPlaces } from '@reps/i18n/places';
import { t, formatTime } from '@reps/i18n';
import { tActivity } from '@reps/i18n/activity';
import { tRoutines } from '@reps/i18n/routines';
import { draftRoutineOf, durationText, exercisesText, routineOfDay } from '@reps/app-core/strength';
import {
  backendRoutineServer,
  sessionExerciseNames,
  strengthData,
  type Routine,
  type WorkoutDraft,
  type WorkoutSession,
} from '@reps/domain-strength';
import type { AccountId } from '@reps/shared/ids';
import {
  AppText,
  Button,
  List,
  Screen,
  StatusBanner,
  HeroImage,
  IconListRow,
  Surface,
  useTheme,
} from '@reps/ui-native';
import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { FEATURE_F_018, FEATURE_F_052, FEATURE_F_108 } from '../feature-constants.ts';
import { PLACES_HREF, ROUTINES_HREF, SCHEDULE_HREF } from '../routes.ts';
import { cancelRestEndNotification } from '../../platform/rest-alerts.ts';
import { useJournalContext } from '../journal-context.ts';
import { endsAccess } from '../use-foreground.ts';
import { readFailureText } from '../read-failure.ts';
import { useRefocus } from '../use-refocus.ts';
import { strengthRoutes } from '../routes.ts';
import { queueDraftWrite } from './draft-writes.ts';
import { finishEffect } from './finish-effect.ts';
import { setsText, shortDate } from './shared.ts';
import { useStartWorkout } from './useStartWorkout.tsx';
import { SessionCard } from './SessionCard.tsx';
import { LoadingLine } from '../ui.tsx';
import { PullToRefresh } from '../PullToRefresh.tsx';
import { RetryBlock } from '../RetryBlock.tsx';
import { useSingleFlight } from '../use-single-flight.ts';

type DraftState = WorkoutDraft | null | 'loading' | 'unreadable';
const PAGE = 20;

const NO_UNREAD: ReadonlySet<string> = new Set();

/**
 * `summary`: what the route shows below the workouts (Training First, ADR-053); it composes other domains.
 * `readUnread`: the sessions with an unread trainer note (F-022), from the route for the same reason; it must be stable.
 * `null` is a failed read: the tags shown stay.
 */
export function WorkoutsScreen({
  summary,
  readUnread,
}: { summary?: ReactNode; readUnread?: (() => Promise<ReadonlySet<string> | null>) | undefined } = {}) {
  const theme = useTheme();
  const { accountId, online, now, today } = useJournalContext();
  const [draft, setDraft] = useState<DraftState>('loading');
  const [sessions, setSessions] = useState<WorkoutSession[] | 'loading' | 'failed'>('loading');
  const [shown, setShown] = useState(PAGE);
  const [moreFailed, setMoreFailed] = useState(false);
  const [refreshError, setRefreshError] = useState<{ kind: string } | null>(null);
  const [loadingMore, once] = useSingleFlight();
  // Task 782: the read asks for the shown page and one more session, which tells whether "more" shows.
  const readSize = useRef(PAGE + 1);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [refocus, setRefocus] = useState(0);
  const [start, resumeDialog] = useStartWorkout(setMessage, () => setDraft(null));
  const [todays, setTodays] = useState<Routine | null>(null);
  useEffect(() => {
    let live = true;
    // No answer or no routine for today: the free workout alone is offered.
    if (FEATURE_F_018 && accountId !== null)
      void backendRoutineServer
        .listRoutines()
        .then((r) => live && setTodays((r.ok && routineOfDay(r.value, today)) || null));
    return () => {
      live = false;
    };
  }, [accountId, today, refocus]);

  const [unread, setUnread] = useState(NO_UNREAD);
  const unreadAsked = useRef(0);
  // Only the last read asked for is shown: a slow pull never brings back the tag of a note opened since.
  const loadUnread = useCallback(async () => {
    const mine = ++unreadAsked.current;
    const found = (await readUnread?.()) ?? null;
    if (found && mine === unreadAsked.current) setUnread(found);
  }, [readUnread]);
  useEffect(() => {
    if (accountId !== null) void loadUnread();
  }, [loadUnread, accountId, refocus]);

  // One finish at a time, on the draft as stored now; null when that workout is no longer the stored one.
  const finishStored = (copy: WorkoutDraft) =>
    queueDraftWrite(async () => {
      const found = await strengthData.loadDraft(copy.accountId);
      if (!found.ok) return { kind: 'storage_unavailable' as const };
      if (found.value?.sessionId !== copy.sessionId) return null;
      return strengthData.finishDraft(found.value, { now: now(), online });
    });
  const reloadDraft = async (account: AccountId) => {
    const r = await strengthData.loadDraft(account);
    setDraft(r.ok ? r.value : 'unreadable');
  };
  // An answer for one workout never replaces or clears the card of another.
  const showFor = (sessionId: WorkoutDraft['sessionId'], next: WorkoutDraft | null) =>
    setDraft((shownDraft) =>
      typeof shownDraft === 'object' && shownDraft?.sessionId === sessionId ? next : shownDraft,
    );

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
        setBusy(true);
        const outcome = await finishStored(found);
        if (!live) return;
        setBusy(false);
        if (outcome === null) await reloadDraft(accountId);
        else if (outcome.kind === 'finished' || outcome.kind === 'already_confirmed') {
          void cancelRestEndNotification();
          showFor(found.sessionId, null);
          await loadSessions();
        } else if (outcome.kind === 'unauthenticated') strengthRoutes.signIn();
        else if (outcome.kind === 'rejected') {
          showFor(found.sessionId, outcome.draft);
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
  const quiet = useRef(false);
  useRefocus((background) => {
    quiet.current = background;
    setRefocus((n) => n + 1);
  });
  useEffect(() => {
    if (refocus === 0 || accountId === null) return;
    let live = true;
    const background = quiet.current;
    quiet.current = false;
    void strengthData.loadDraft(accountId).then((r) => live && setDraft(r.ok ? r.value : 'unreadable'));
    void strengthData.listSessions(null, null, readSize.current).then((r) => {
      if (!live) return;
      if (r.ok) {
        setRefreshError(null);
        return setSessions(r.value);
      }
      const keeps = background && !endsAccess(r.error);
      setSessions((prev) => (keeps && Array.isArray(prev) ? prev : 'failed'));
    });
    return () => {
      live = false;
    };
  }, [refocus, accountId]);

  if (accountId === null) return null;

  // Task 880 (as the web): a failed next page keeps the loaded history; "Încearcă din nou" asks for the same page again.
  const showMore = async () => {
    setMoreFailed(false);
    const size = shown + PAGE + 1;
    // Set before the await so a reread started meanwhile asks for the longer list too.
    const before = readSize.current;
    readSize.current = size;
    const found = await strengthData.listSessions(null, null, size);
    if (!found.ok) {
      readSize.current = before;
      return setMoreFailed(true);
    }
    setRefreshError(null);
    setSessions(found.value);
    setShown(size - 1);
  };

  const readSessions = async () => {
    setSessions('loading');
    setRefreshError(null);
    const found = await strengthData.listSessions(null, null, readSize.current);
    setSessions(found.ok ? found.value : 'failed');
  };

  const refreshWorkouts = async () => {
    const [found, list] = await Promise.all([
      strengthData.loadDraft(accountId),
      strengthData.listSessions(null, null, readSize.current),
    ]);
    setDraft(found.ok ? found.value : 'unreadable');
    setRefreshError(list.ok ? null : list.error);
    if (list.ok) return setSessions(list.value);
    // A failed pull keeps the shown history unless the access ended.
    setSessions((prev) => (Array.isArray(prev) && !endsAccess(list.error) ? prev : 'failed'));
  };

  const retry = async (frozen: WorkoutDraft) => {
    setMessage(null);
    setBusy(true);
    const outcome = await finishStored(frozen);
    setBusy(false);
    if (outcome === null) return void reloadDraft(frozen.accountId);
    const effect = finishEffect(outcome);
    if (effect.next === 'done') {
      void cancelRestEndNotification();
      showFor(frozen.sessionId, null);
      return void strengthData
        .listSessions(null, null, readSize.current)
        .then((r) => setSessions(r.ok ? r.value : 'failed'));
    }
    if (effect.draft) showFor(frozen.sessionId, effect.draft);
    if (effect.messageKey) setMessage(t(effect.messageKey));
    if (effect.next === 'signIn') strengthRoutes.signIn();
  };

  const current = typeof draft === 'object' ? draft : null;
  return (
    <Screen scroll refreshControl={<PullToRefresh onRefresh={() => Promise.all([refreshWorkouts(), loadUnread()])} />}>
      <Surface style={{ alignItems: 'center', gap: theme.spacing.space2, padding: theme.spacing.space6 }}>
        <HeroImage art="antrenamente" variant="thumb" />
        <AppText variant="title">{t('workouts.title')}</AppText>
        <View style={{ alignSelf: 'stretch', gap: theme.spacing.space2 }}>
          {current && current.status !== 'unconfirmed' ? (
            <Button label={t('journal.resumeWorkout')} onPress={() => strengthRoutes.active()} />
          ) : draft === null ? (
            <>
              <Button icon="dumbbell" label={t('journal.startWorkout')} onPress={() => void start()} />
              {todays ? (
                <Button
                  variant="secondary"
                  label={t('workouts.startRoutine', { name: todays.name })}
                  onPress={() => void start(draftRoutineOf(todays))}
                />
              ) : null}
            </>
          ) : null}
        </View>
      </Surface>
      {draft === 'loading' ? <LoadingLine /> : null}
      {draft === 'unreadable' ? <StatusBanner tone="error" message={t('workouts.draftUnreadable')} /> : null}
      {current && current.status === 'unconfirmed' ? (
        <>
          <StatusBanner message={t('workouts.unconfirmedCard')} />
          <AppText>{t('workouts.unconfirmedStartBlocked')}</AppText>
          <Button label={t('action.retry')} disabled={busy} onPress={() => void retry(current)} />
        </>
      ) : null}
      {message ? <StatusBanner tone="error" message={message} /> : null}
      <List>
        <IconListRow icon="calendar" label={t('workouts.calendar')} onClick={() => strengthRoutes.calendar()} />
        {FEATURE_F_018 && FEATURE_F_052 ? (
          <IconListRow
            icon="dumbbell"
            iconTone="fresh"
            label={tPlaces('strength.location.title')}
            onClick={() => router.push(PLACES_HREF)}
          />
        ) : null}
        {FEATURE_F_018 && FEATURE_F_108 ? (
          <IconListRow
            icon="notebook"
            iconTone="accent"
            label={t('schedule.title')}
            onClick={() => router.push(SCHEDULE_HREF)}
          />
        ) : null}
        <IconListRow icon="chart" label={tActivity('activity.link')} onClick={strengthRoutes.activity} />
      </List>
      <AppText variant="body" accessibilityRole="header">
        {t('workouts.history')}
      </AppText>
      {sessions === 'loading' ? <LoadingLine /> : null}
      {sessions === 'failed' ? <RetryBlock text={t('error.generic')} onRetry={() => void readSessions()} /> : null}
      {Array.isArray(sessions) && sessions.length === 0 ? <AppText color="muted">{t('workouts.empty')}</AppText> : null}
      {refreshError && Array.isArray(sessions) ? (
        <StatusBanner tone="error" message={readFailureText(refreshError)} />
      ) : null}
      {Array.isArray(sessions)
        ? sessions
            .slice(0, shown)
            .map((s, index) => (
              <SessionCard
                key={s.id}
                index={index}
                title={s.routineName ?? shortDate(s.sessionDate, today)}
                when={[
                  s.routineName ? shortDate(s.sessionDate, today) : null,
                  s.durationSeconds ? formatTime(s.confirmedAt) : null,
                ]
                  .filter(Boolean)
                  .join(', ')}
                duration={durationText(s.durationSeconds)}
                exercises={exercisesText(s.sets)}
                sets={setsText(s.sets.length)}
                detail={sessionExerciseNames(s.sets)}
                tag={unread.has(s.id) ? t('note.new') : null}
                onPress={() => strengthRoutes.session(s.id)}
              />
            ))
        : null}
      {moreFailed ? <StatusBanner tone="error" message={t('error.generic')} /> : null}
      {Array.isArray(sessions) && sessions.length > shown ? (
        <Button
          variant="secondary"
          label={moreFailed ? t('action.retry') : t('workouts.loadMore')}
          disabled={loadingMore}
          onPress={() => once(showMore)}
        />
      ) : null}
      {FEATURE_F_018 ? (
        <List>
          <IconListRow icon="list" label={tRoutines('routines.title')} onClick={() => router.push(ROUTINES_HREF)} />
        </List>
      ) : null}
      {summary}
      {resumeDialog}
    </Screen>
  );
}
