// CMP-134 WorkoutStartCard, the workout part of SCR-010 Journal today (F-018, F-019; screens.md SCR-010): "Începe
// antrenamentul" with no draft, "Continuă antrenamentul" with one, and the read-only unconfirmed card (RV3-003, UI-D21)
// whose "Încearcă din nou" resends the finish with its stored operation id (D-426, BR-019). The last confirmed session
// is one line under it; if that read fails the card still offers its action (SCR-010 Partial state). A start that
// meets a draft opens SCR-029 (BR-022, D-315).
import { useCallback, useEffect, useState, type ReactElement, useRef } from 'react';
import { t } from '@reps/i18n';
import { civilDateAt } from '@reps/shared/time';
import { exercisesText } from '@reps/app-core/strength';
import {
  Button,
  LoadingState,
  StatusTag,
  ReadError,
  useRetryName,
  HeroImage,
  MacroBar,
} from '../../../ui-kit/index.ts';
import { planProgress, type WorkoutDraft, type WorkoutSession } from '@reps/domain-strength/model';
import { Elapsed } from './Elapsed.tsx';
import { ResumeOrDiscardDialog } from './ResumeOrDiscardDialog.tsx';
import { Problem, setsText, shortDate, useUnreadNotes, type StrengthContext } from './shared.tsx';
import './strength.css';

/** How many of the newest sessions are read first to find the newest one with an unread note. */
const RECENT_SESSIONS = 20;

type DraftState = WorkoutDraft | null | 'loading' | 'unreadable';

export function WorkoutStartCard({ ctx }: { ctx: StrengthContext }): ReactElement {
  const { data, accountId, nav, now, zone, online } = ctx;
  const [draft, setDraft] = useState<DraftState>('loading');
  const [sessions, setSessions] = useState<WorkoutSession[] | 'failed' | 'loading'>('loading');
  const [conflict, setConflict] = useState<WorkoutDraft | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const today = civilDateAt(now(), zone);
  const starting = useRef(false);
  const retryName = useRetryName(t('action.retry'));

  const unread = useUnreadNotes(ctx);
  const [noted, setNoted] = useState<WorkoutSession | null>(null);
  // Task 782: the card shows the newest session, so it reads one.
  const loadSessions = useCallback(
    () => data.listSessions(null, null, 1).then((r): WorkoutSession[] | 'failed' => (r.ok ? r.value : 'failed')),
    [data],
  );

  useEffect(() => {
    let live = true;
    void data.loadDraft(accountId).then((r) => live && setDraft(r.ok ? r.value : 'unreadable'));
    return () => {
      live = false;
    };
  }, [data, accountId]);

  useEffect(() => {
    let live = true;
    void loadSessions().then((found) => live && setSessions(found));
    return () => {
      live = false;
    };
  }, [loadSessions]);

  // The newest session with an unread note: the newest session if it has one, else found in a list read (newest first as
  // C-ST-12), the whole history only when the newest sessions hold none. A failed read shows no link.
  const loading = sessions === 'loading';
  const newest = typeof sessions === 'string' ? undefined : sessions[0];
  useEffect(() => {
    // The list that would name the newest session has not answered yet: searching now would read it twice.
    if (loading) return;
    let live = true;
    const find = async () => {
      if (newest && unread.has(newest.id)) return newest;
      if (unread.size === 0) return null;
      const recent = await data.listSessions(null, null, RECENT_SESSIONS);
      if (!recent.ok) return null;
      const found = recent.value.find((s) => unread.has(s.id));
      if (found || recent.value.length < RECENT_SESSIONS || !live) return found ?? null;
      const all = await data.listSessions(null, null);
      return (all.ok && all.value.find((s) => unread.has(s.id))) || null;
    };
    void find().then((found) => live && setNoted(found));
    return () => {
      live = false;
    };
  }, [data, unread, newest, loading]);

  const start = async () => {
    if (starting.current) return;
    starting.current = true;
    setMessage(null);
    const started = await data.startDraft({ accountId, now: now(), zone });
    starting.current = false;
    if (started.ok) return nav.go(nav.active);
    if (started.error.kind === 'session_active') return setConflict(started.error.draft);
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
    const outcome = await data.finishDraft(frozen, { now: now(), online });
    setBusy(false);
    switch (outcome.kind) {
      case 'superseded': {
        const found = await data.loadDraft(accountId);
        return setDraft(found.ok ? found.value : 'unreadable');
      }
      case 'finished':
      case 'already_confirmed':
        setDraft(null);
        setSessions(await loadSessions());
        return;
      case 'unconfirmed':
        setDraft(outcome.draft);
        return setMessage(t('active.unconfirmed'));
      case 'unauthenticated':
        // SM-3 row 18 (D-486): the draft stays frozen with its operation id; sign-in opens with the expired banner.
        setDraft(outcome.draft);
        return ctx.sessionEnded();
      case 'offline':
        return setMessage(t('active.offlineFinish'));
      case 'rejected':
        setDraft(outcome.draft);
        return setMessage(t(outcome.error.kind === 'consent_required' ? 'consent.required' : 'active.rejected'));
      case 'storage_unavailable':
        return setMessage(t('active.finishFailed'));
    }
  };

  const discardOther = async () => {
    if (!conflict) return;
    const done = await data.discardDraft(conflict);
    setConflict(null);
    if (!done.ok)
      return setMessage(t(done.error.kind === 'unconfirmed' ? 'active.unconfirmedNoDiscard' : 'active.discardFailed'));
    setDraft(null);
  };

  const reloadSessions = async () => {
    setSessions('loading'); // a second failure is announced again
    setSessions(await loadSessions());
  };

  const current = typeof draft === 'object' ? draft : null;
  const progress = current ? planProgress(current) : null;
  const last = newest ?? null;
  const withNote = noted && unread.has(noted.id) ? noted : null;
  return (
    <div className="strength__card strength__start">
      <div className="strength__start-art">
        <HeroImage
          art={document.documentElement.dataset.theme === 'femeie' ? 'original-f-work' : 'original-b-work'}
          variant="banner"
        />
        {current && current.status !== 'unconfirmed' ? <StatusTag tone="info" text={t('workouts.inProgress')} /> : null}
      </div>
      {draft === 'loading' ? <LoadingState rows={1} /> : null}
      {draft === 'unreadable' ? <ReadError text={t('workouts.draftUnreadable')} /> : null}
      {current && current.status === 'unconfirmed' ? (
        <>
          <StatusTag tone="warn" text={t('workouts.unconfirmedCard')} />
          <p>{t('workouts.unconfirmedStartBlocked')}</p>
          <Button
            variant="secondary"
            busy={busy}
            onPress={() => void retry(current)}
            {...(retryName ? { accessibleName: retryName } : {})}
          >
            {t('action.retry')}
          </Button>
        </>
      ) : current ? (
        <>
          <p className="strength__cue">{t('workouts.todaySession')}</p>
          <div className="strength__start-name">
            {current.routine ? <h3 className="card__title">{current.routine.name}</h3> : null}
            <p>
              {[current.sets.length > 0 ? exercisesText(current.sets) : null, setsText(current.sets.length)]
                .filter(Boolean)
                .join(' · ')}
            </p>
            <Elapsed startedAt={current.startedAt} now={now} />
          </div>
          {progress ? (
            <MacroBar
              label={t('workouts.sessionProgress')}
              valueText={t('active.planProgress', { done: String(progress.done), total: String(progress.total) })}
              fraction={progress.total > 0 ? progress.done / progress.total : 0}
              tone="fresh"
            />
          ) : null}
          <a className="btn btn--primary strength__resume" href={nav.href(nav.active)}>
            <span className="btn__label">{t('journal.resumeWorkout')}</span>
          </a>
        </>
      ) : draft === null ? (
        <Button variant="secondary" onPress={() => void start()}>
          {t('journal.startWorkout')}
        </Button>
      ) : null}
      <Problem text={message} />
      {sessions === 'failed' ? <ReadError text={t('error.generic')} onRetry={() => void reloadSessions()} /> : null}
      {last ? (
        <p>
          {t('journal.lastSession', { date: shortDate(last.sessionDate, today), sets: setsText(last.sets.length) })}
        </p>
      ) : null}
      {withNote ? (
        <p>
          <a className="link" href={nav.href(nav.session(withNote.id))}>
            {t('journal.newNote')}
          </a>
        </p>
      ) : null}
      <ResumeOrDiscardDialog
        open={conflict !== null}
        unconfirmed={conflict?.status === 'unconfirmed'}
        onContinue={() => nav.go(nav.active)}
        onDiscard={() => void discardOther()}
        onClose={() => setConflict(null)}
      />
    </div>
  );
}
