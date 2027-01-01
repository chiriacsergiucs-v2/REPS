// SCR-020 Workouts (F-018, F-019; screens.md): start or continue the one workout draft, the unconfirmed-draft card, and
// the history of confirmed sessions, newest first. A second start while a draft exists opens SCR-029 (D-315).
import { useEffect, useRef, useState, type ReactElement } from 'react';
import { t, type MessageKey, formatTime } from '@reps/i18n';
import { draftRoutineOf, durationText, exercisesText, routineOfDay } from '@reps/app-core/strength';
import type { RoutineServer } from '@reps/domain-strength';
import { tActivity } from '@reps/i18n/activity';
import { compareDecimals } from '@reps/shared/decimal';
import { civilDateAt, type CivilDate } from '@reps/shared/time';
import {
  Button,
  EmptyState,
  HeroImage,
  Icon,
  IconListRow,
  type IconName,
  LoadingState,
  StatusTag,
  useDocumentTitle,
  ReadError,
} from '../../../ui-kit/index.ts';
import {
  convertLoad,
  sessionExerciseNames,
  weekdayOfDate,
  type Routine,
  type WorkoutDraft,
  type WorkoutSession,
} from '@reps/domain-strength/model';
import { ResumeOrDiscardDialog } from './ResumeOrDiscardDialog.tsx';
import type { FinishStatusParts } from './finish-status.tsx';
import { inputText, Problem, setsText, shortDate, useUnreadNotes, type StrengthContext } from './shared.tsx';
import { useStartWorkout } from './useStartWorkout.ts';
import './strength.css';

/** The tones of the link circles and duration pills, in the drawn order. */
const TONES = ['brand', 'fresh', 'accent'] as const;
type PageLink = { to: string; title: string; icon: IconName; tone?: (typeof TONES)[number] };

const PAGE = 10;

// UIAC-SCR020-03: the import offer (F-023) is dismissed per account on this device; a display preference, no journal
// data (screens.md SCR-020 state ownership).
const offerKey = (accountId: string) => `reps.importOfferDismissed.${accountId}`;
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

/** A row of the screen's links: a ready href and a translated title. */
export interface WorkoutsLink {
  to: string;
  title: string;
}

/** "Luni, 7 dec.": the weekday tells two rows of the same exercises apart. */
const dayTitle = (date: CivilDate, today: CivilDate): string =>
  `${t(`schedule.weekday.${weekdayOfDate(date)}` as MessageKey)}, ${shortDate(date, today)}`;

/** The heaviest set of the session as stored, compared in kilograms (BR-015). */
function topLoad(session: WorkoutSession): string | null {
  const kg = (s: WorkoutSession['sets'][number]) => convertLoad(s.loadValue, s.loadUnit, 'kg');
  const top = session.sets.reduce<WorkoutSession['sets'][number] | null>(
    (best, s) => (best === null || compareDecimals(kg(s), kg(best)) > 0 ? s : best),
    null,
  );
  return top ? t('workouts.topLoad', { load: `${inputText(top.loadValue)} ${top.loadUnit}` }) : null;
}

export function WorkoutsScreen({
  ctx,
  finishStatus,
  summary,
  routines,
  routineServer,
  places,
  schedule,
}: {
  ctx: StrengthContext;
  /** F-059 confirmation state (Task 247), passed only by a build that enables it (T-201). */
  finishStatus?: FinishStatusParts | undefined;
  /** Training First (ADR-053): the dashboard below the history, composed by the app (UI-D02). */
  summary?: ReactElement | undefined;
  /** The row of the personal routines (F-010). */
  routines?: WorkoutsLink | undefined;
  /** Reads the routines, to offer today's (F-010). */
  routineServer?: Pick<RoutineServer, 'listRoutines'> | undefined;
  /** The row of the training places (F-052, Task 294), passed only by a build that enables it (T-201). */
  places?: WorkoutsLink | undefined;
  /** The row of the training schedule (SCR-081, F-108), passed only by a build that enables it (T-201). */
  schedule?: WorkoutsLink | undefined;
}): ReactElement {
  const { data, accountId, nav, now, zone, online } = ctx;
  const [draft, setDraft] = useState<WorkoutDraft | null | 'loading' | 'unreadable'>('loading');
  const [sessions, setSessions] = useState<WorkoutSession[] | 'loading' | 'failed'>('loading');
  const [shown, setShown] = useState(PAGE);
  const [moreFailed, setMoreFailed] = useState(false);
  // Task 782: the read asks for the shown page and one more session, which tells whether "more" shows.
  const readSize = useRef(PAGE + 1);
  const [message, setMessage] = useState<string | null>(null);
  // Task 247: set once the launch retry below is acknowledged by the server.
  const [confirmed, setConfirmed] = useState(false);
  const [offerShown, setOfferShown] = useState(() => !importOfferDismissed(accountId));
  useDocumentTitle(t('workouts.title'));
  const historyRef = useRef<HTMLHeadingElement>(null);
  const today = civilDateAt(now(), zone);
  const unread = useUnreadNotes(ctx);
  const starter = useStartWorkout(ctx, setMessage, () => setDraft(null));
  const [todays, setTodays] = useState<Routine | null>(null);

  useEffect(() => {
    let active = true;
    // No answer or no routine for today: the free workout alone is offered.
    void routineServer?.listRoutines().then((r) => active && setTodays((r.ok && routineOfDay(r.value, today)) || null));
    return () => {
      active = false;
    };
  }, [routineServer, today]);

  useEffect(() => {
    let live = true;
    const loadSessions = () =>
      data.listSessions(null, null, readSize.current).then((r) => live && setSessions(r.ok ? r.value : 'failed'));
    void data.loadDraft(accountId).then(async (r) => {
      if (!live) return;
      const found = r.ok ? r.value : null;
      setDraft(r.ok ? found : 'unreadable');
      // UIAC-SCR020-02 (D-426, BR-019): an unconfirmed finish is retried once at launch with its stored operation id.
      if (found && found.status === 'unconfirmed' && online) {
        const outcome = await data.finishDraft(found, { now: now(), online });
        if (!live) return;
        if (outcome.kind === 'superseded') {
          const stored = await data.loadDraft(accountId);
          if (live) setDraft(stored.ok ? stored.value : 'unreadable');
        } else if (outcome.kind === 'finished' || outcome.kind === 'already_confirmed') {
          setDraft(null);
          setConfirmed(true);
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

  // Task 880: a failed next page keeps the loaded history; "Încearcă din nou" asks for the same page again.
  const showMore = async () => {
    setMoreFailed(false);
    const size = shown + PAGE + 1;
    const found = await data.listSessions(null, null, size);
    if (!found.ok) return setMoreFailed(true);
    readSize.current = size;
    setSessions(found.value);
    setShown(size - 1);
  };

  const reloadHistory = async () => {
    setSessions('loading');
    const found = await data.listSessions(null, null, readSize.current);
    setSessions(found.ok ? found.value : 'failed');
  };

  const live = typeof draft === 'object' ? draft : null;
  // The drawn links; the others follow the history.
  const drawnLinks: (PageLink | null)[] = [
    nav.calendar
      ? { to: nav.href(nav.calendar()), title: t('workouts.calendar'), icon: 'calendar', tone: 'brand' }
      : null,
    places ? { ...places, icon: 'dumbbell', tone: 'fresh' } : null,
    schedule ? { ...schedule, icon: 'notebook', tone: 'accent' } : null,
    { to: nav.href(`${nav.workouts}/activitate`), title: tActivity('activity.link'), icon: 'chart', tone: 'brand' },
  ];
  const otherLinks: (PageLink | null)[] = [
    routines ? { ...routines, icon: 'list' } : null,
    nav.exportPath ? { to: nav.href(nav.exportPath), title: t('workouts.export'), icon: 'download' } : null,
  ];
  return (
    <section className="strength workouts">
      <div className="card workouts__hero">
        <HeroImage art="antrenamente" variant="thumb" />
        <h1 tabIndex={-1} className="screen__title">
          {t('workouts.title')}
        </h1>
        {live && live.status !== 'unconfirmed' ? (
          <a className="btn btn--primary" href={nav.href(nav.active)}>
            <span className="btn__label">{t('journal.resumeWorkout')}</span>
          </a>
        ) : draft === null ? (
          <>
            <Button variant="primary" onPress={() => void starter.start()}>
              {t('journal.startWorkout')}
            </Button>
            {todays ? (
              <Button variant="secondary" onPress={() => void starter.start(draftRoutineOf(todays))}>
                {t('workouts.startRoutine', { name: todays.name })}
              </Button>
            ) : null}
          </>
        ) : null}
      </div>
      {finishStatus ? (
        <finishStatus.Status state={live?.status === 'unconfirmed' ? 'pending' : confirmed ? 'confirmed' : null} />
      ) : null}
      {draft === 'loading' ? <LoadingState rows={1} /> : null}
      {draft === 'unreadable' ? <ReadError text={t('workouts.draftUnreadable')} /> : null}
      {live && live.status === 'unconfirmed' ? (
        <div className="strength__card">
          <StatusTag tone="warn" text={t('workouts.unconfirmedCard')} />
          <p>{t('workouts.unconfirmedStartBlocked')}</p>
          <a className="btn btn--primary" href={nav.href(nav.active)}>
            <span className="btn__label">{t('journal.resumeWorkout')}</span>
          </a>
        </div>
      ) : null}
      <Problem text={message} />
      <nav aria-label={t('workouts.links')}>
        <ul className="list">
          {drawnLinks.map((link) =>
            link ? (
              <li key={link.to}>
                <IconListRow
                  icon={link.icon}
                  {...(link.tone === undefined ? {} : { iconTone: link.tone })}
                  label={link.title}
                  to={link.to}
                />
              </li>
            ) : null,
          )}
        </ul>
      </nav>
      <section className="workouts__history" aria-labelledby="workouts-history">
        <h2 id="workouts-history" className="card__title" ref={historyRef} tabIndex={-1}>
          {t('workouts.history')}
        </h2>
        {sessions === 'loading' ? <LoadingState rows={3} /> : null}
        {sessions === 'failed' ? <ReadError text={t('error.generic')} onRetry={() => void reloadHistory()} /> : null}
        {Array.isArray(sessions) && sessions.length === 0 ? <EmptyState text={t('workouts.empty')} /> : null}
        {Array.isArray(sessions) && sessions.length > 0 ? (
          <ul className="workouts__sessions">
            {sessions.slice(0, shown).map((s, index) => {
              const when = [
                s.routineName ? dayTitle(s.sessionDate, today) : null,
                s.durationSeconds ? formatTime(s.confirmedAt, ctx.zone) : null,
              ]
                .filter(Boolean)
                .join(', ');
              const duration = durationText(s.durationSeconds);
              const detail = [sessionExerciseNames(s.sets), topLoad(s)].filter(Boolean).join(' · ');
              return (
                <li key={s.id}>
                  <a className="workouts__session" href={nav.href(nav.session(s.id))}>
                    <span className="workouts__session-head">
                      <span className="row__title">{s.routineName ?? dayTitle(s.sessionDate, today)}</span>{' '}
                      {duration ? (
                        <span
                          className={['workouts__pill', `workouts__pill--${TONES[index % TONES.length]}`].join(' ')}
                        >
                          {duration}
                        </span>
                      ) : null}
                    </span>{' '}
                    {when ? <span className="row__meta">{when}</span> : null}{' '}
                    <span className="workouts__counts">
                      <span>
                        <Icon name="dumbbell" />
                        {exercisesText(s.sets)}
                      </span>{' '}
                      <span>
                        <Icon name="history" />
                        {setsText(s.sets.length)}
                      </span>
                    </span>{' '}
                    {detail ? <span className="row__meta">{detail}</span> : null}{' '}
                    {unread.has(s.id) ? <StatusTag tone="info" text={t('note.new')} /> : null}
                  </a>
                </li>
              );
            })}
          </ul>
        ) : null}
        {moreFailed ? <p role="alert">{t('error.generic')}</p> : null}
        {Array.isArray(sessions) && sessions.length > shown ? (
          <div className="btn-group btn-group--stack">
            <Button variant="secondary" onPress={() => void showMore()}>
              {moreFailed ? t('action.retry') : t('workouts.loadMore')}
            </Button>
          </div>
        ) : null}
      </section>
      {otherLinks.some(Boolean) ? (
        <ul className="list">
          {otherLinks.map((link) =>
            link ? (
              <li key={link.to}>
                <IconListRow icon={link.icon} label={link.title} to={link.to} />
              </li>
            ) : null,
          )}
        </ul>
      ) : null}
      {nav.importPath && offerShown && Array.isArray(sessions) && sessions.length > 0 ? (
        <div className="strength__card">
          <p>{t('workouts.importOffer')}</p>
          <div className="btn-group">
            <a className="btn btn--secondary" href={nav.href(nav.importPath)}>
              <span className="btn__label">{t('workouts.import')}</span>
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
        </div>
      ) : null}
      {summary}
      <ResumeOrDiscardDialog
        open={starter.conflict !== null}
        unconfirmed={starter.conflict?.status === 'unconfirmed'}
        onContinue={() => nav.go(nav.active)}
        onDiscard={() => void starter.discardOther()}
        onClose={starter.dismiss}
      />
    </section>
  );
}
