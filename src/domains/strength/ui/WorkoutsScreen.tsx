// SCR-020 Workouts (F-018, F-019; screens.md): start or continue the one workout draft, the unconfirmed-draft card, and
// the history of confirmed sessions, newest first. A second start while a draft exists opens SCR-029 (D-315).
import { useEffect, useRef, useState, type ReactElement } from 'react';
import { t } from '../../../platform/i18n/index.ts';
import { civilDateAt } from '../../../shared/time.ts';
import { Button, EmptyState, ErrorState, Icon, LoadingState, StatusTag } from '../../../ui-kit/index.ts';
import type { WorkoutDraft, WorkoutSession } from '../model/index.ts';
import { ResumeOrDiscardDialog } from './dialogs.tsx';
import { Problem, setsText, useUnreadNotes, weekdayDate, type StrengthContext } from './shared.tsx';
import './strength.css';

const PAGE = 20;

// UIAC-SCR020-03: the import offer (F-023) is dismissed per account on this device; a display preference, no journal
// data (screens.md SCR-020 state ownership).
const offerKey = (accountId: string) => `ritm.importOfferDismissed.${accountId}`;
function importOfferDismissed(accountId: string): boolean {
  try {
    return window.localStorage.getItem(offerKey(accountId)) === '1';
  } catch {
    return false;
  }
}
function dismissImportOffer(accountId: string): void {
  try {
    window.localStorage.setItem(offerKey(accountId), '1');
  } catch {
    // Storage unavailable: the offer is hidden for this visit only.
  }
}

export function WorkoutsScreen({ ctx }: { ctx: StrengthContext }): ReactElement {
  const { data, accountId, nav, now, zone, online } = ctx;
  const [draft, setDraft] = useState<WorkoutDraft | null | 'loading' | 'unreadable'>('loading');
  const [sessions, setSessions] = useState<WorkoutSession[] | 'loading' | 'failed'>('loading');
  const [shown, setShown] = useState(PAGE);
  const [conflict, setConflict] = useState<WorkoutDraft | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [offerShown, setOfferShown] = useState(() => !importOfferDismissed(accountId));
  const historyRef = useRef<HTMLHeadingElement>(null);
  const today = civilDateAt(now(), zone);
  const [attempt, setAttempt] = useState(0);
  const [retrying, setRetrying] = useState(false);
  const unread = useUnreadNotes(ctx);

  useEffect(() => {
    let live = true;
    const loadSessions = () =>
      data.listSessions(null, null).then((r) => live && setSessions(r.ok ? r.value : 'failed'));
    void data.loadDraft(accountId).then(async (r) => {
      if (!live) return;
      const found = r.ok ? r.value : null;
      setDraft(r.ok ? found : 'unreadable');
      // UIAC-SCR020-02 (D-426, BR-019): an unconfirmed finish is retried once at launch with its stored operation id.
      if (found && found.status === 'unconfirmed' && online) {
        const outcome = await data.finishDraft(found, { now: now(), online });
        if (!live) return;
        if (outcome.kind === 'finished' || outcome.kind === 'already_confirmed') {
          setDraft(null);
          await loadSessions();
        } else if (outcome.kind === 'unauthenticated') {
          // SM-3 row 18 (D-486): the session has ended; the frozen draft stays and sign-in opens.
          ctx.sessionEnded();
        } else if (outcome.kind === 'rejected') {
          // The data layer keeps the draft and makes it editable again; D-502 (G-144) names a withdrawn consent.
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
  }, [data, accountId]);

  // The list error offers its own retry; the draft and the start card are not reloaded (screens.md SCR-020 Error).
  useEffect(() => {
    if (attempt === 0) return;
    let live = true;
    void data.listSessions(null, null).then((r) => live && setSessions(r.ok ? r.value : 'failed'));
    return () => {
      live = false;
    };
  }, [data, attempt]);

  const retryFinish = async (frozen: WorkoutDraft) => {
    setMessage(null);
    setRetrying(true);
    const outcome = await data.finishDraft(frozen, { now: now(), online });
    setRetrying(false);
    switch (outcome.kind) {
      case 'finished':
      case 'already_confirmed':
        setDraft(null);
        setAttempt((n) => n + 1);
        return;
      case 'unauthenticated':
        setDraft(outcome.draft);
        return ctx.sessionEnded();
      case 'offline':
        return setMessage(t('active.offlineFinish'));
      case 'unconfirmed':
        setDraft(outcome.draft);
        return setMessage(t('active.unconfirmed'));
      case 'rejected':
        setDraft(outcome.draft);
        return setMessage(t(outcome.error.kind === 'consent_required' ? 'consent.required' : 'active.rejected'));
      case 'storage_unavailable':
        return setMessage(t('active.storageFailed'));
    }
  };

  const start = async () => {
    const started = await data.startDraft({ accountId, now: now(), zone });
    if (started.ok) return nav.go(nav.active);
    if (started.error.kind === 'session_active') return setConflict(started.error.draft);
    setMessage(started.error.kind === 'unreadable' ? t('workouts.draftUnreadable') : t('active.storageUnavailable'));
  };

  const discardOther = async () => {
    if (!conflict) return;
    const done = await data.discardDraft(conflict);
    setConflict(null);
    if (!done.ok) return setMessage(t('active.unconfirmedNoDiscard'));
    setDraft(null);
  };

  const live = typeof draft === 'object' ? draft : null;
  return (
    <section className="strength">
      <h1 tabIndex={-1} className="screen__title">
        {t('workouts.title')}
      </h1>
      <div className="card strength__card">
        {draft === 'loading' ? <LoadingState rows={1} /> : null}
        {draft === 'unreadable' ? <p role="alert">{t('workouts.draftUnreadable')}</p> : null}
        {live && live.status === 'unconfirmed' ? (
          <>
            <div className="strength__unconfirmed">
              <StatusTag tone="warn" text={t('workouts.unconfirmedCard')} />
              <Button variant="primary" busy={retrying} onPress={() => void retryFinish(live)}>
                {t('action.retry')}
              </Button>
            </div>
            <p>{t('workouts.unconfirmedStartBlocked')}</p>
            <a className="btn btn--secondary" href={nav.href(nav.active)}>
              <span className="btn__label">{t('journal.resumeWorkout')}</span>
            </a>
          </>
        ) : live ? (
          <a className="btn btn--primary" href={nav.href(nav.active)}>
            <span className="btn__label">{t('journal.resumeWorkout')}</span>
          </a>
        ) : draft === null ? (
          <Button variant="primary" onPress={() => void start()}>
            {t('journal.startWorkout')}
          </Button>
        ) : null}
      </div>
      <Problem text={message} />
      {nav.importPath && offerShown && Array.isArray(sessions) && sessions.length > 0 ? (
        <section className="card strength__card" aria-labelledby="import-offer">
          <h2 id="import-offer">{t('workouts.importOffer')}</h2>
          <div className="strength__actions">
            <a className="btn btn--secondary" href={nav.href(nav.importPath)}>
              <span className="btn__label">{t('workouts.importAction')}</span>
            </a>
            <Button
              variant="text"
              onPress={() => {
                dismissImportOffer(accountId);
                setOfferShown(false);
                historyRef.current?.focus();
              }}
            >
              {t('workouts.importDismiss')}
            </Button>
          </div>
        </section>
      ) : null}
      {nav.calendar || nav.exportPath ? (
        <nav className="strength__tabs" aria-label={t('workouts.links')}>
          {nav.calendar ? (
            <a className="strength__tab" href={nav.href(nav.calendar())}>
              {t('workouts.calendar')}
            </a>
          ) : null}
          {nav.exportPath ? (
            <a className="strength__tab" href={nav.href(nav.exportPath)}>
              {t('workouts.export')}
            </a>
          ) : null}
        </nav>
      ) : null}
      <h2 ref={historyRef} tabIndex={-1}>
        {t('workouts.history')}
      </h2>
      {sessions === 'loading' ? <LoadingState rows={3} /> : null}
      {sessions === 'failed' ? (
        <ErrorState
          onRetry={() => {
            setSessions('loading');
            setAttempt((n) => n + 1);
          }}
        />
      ) : null}
      {Array.isArray(sessions) && sessions.length === 0 ? <EmptyState text={t('workouts.empty')} /> : null}
      {Array.isArray(sessions) && sessions.length > 0 ? (
        <ul className="strength__list">
          {sessions.slice(0, shown).map((s) => (
            <li key={s.id}>
              <div className="row">
                <a className="row__main" href={nav.href(nav.session(s.id))}>
                  <span className="row__text">
                    <span className="row__title">{weekdayDate(s.sessionDate, today)}</span>{' '}
                    <span className="row__meta">
                      {[[...new Set(s.sets.map((x) => x.exerciseName))].join(', '), setsText(s.sets.length)].join(
                        ' · ',
                      )}
                    </span>
                  </span>
                  {unread.has(s.id) ? <StatusTag tone="info" text={t('note.new')} /> : null}
                  <Icon name="chevron-right" />
                </a>
              </div>
            </li>
          ))}
        </ul>
      ) : null}
      {Array.isArray(sessions) && sessions.length > shown ? (
        <Button variant="secondary" onPress={() => setShown((n) => n + PAGE)}>
          {t('workouts.loadMore')}
        </Button>
      ) : null}
      <ResumeOrDiscardDialog
        open={conflict !== null}
        unconfirmed={conflict?.status === 'unconfirmed'}
        onContinue={() => nav.go(nav.active)}
        onDiscard={() => void discardOther()}
        onClose={() => setConflict(null)}
      />
    </section>
  );
}
