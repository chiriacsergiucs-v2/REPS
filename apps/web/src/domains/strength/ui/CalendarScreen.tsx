// SCR-023 Calendar (F-045; screens.md): a Monday-first month grid that marks the dates with at least one confirmed, live
// session of the owner (BR-042), and the sessions of a chosen date. Drafts are never marked (AC-F045-04); the counts
// come from the owner-only view `strength_calendar_days` (D-409). Each marked day is a button with its count as text.
import { useEffect, useState, type ReactElement, useRef } from 'react';
import { formatCivilDate, LOCALE, t } from '@reps/i18n';
import type { CivilDate, CivilMonth } from '@reps/shared/time';
import { civilDateAt } from '@reps/shared/time';
import {
  DateStepper,
  EmptyState,
  HeroImage,
  ListRow,
  LoadingState,
  useDocumentTitle,
  ReadError,
} from '../../../ui-kit/index.ts';
import {
  lastDayOf,
  monthGrid,
  sessionExerciseNames,
  type CalendarDay,
  type WorkoutSession,
} from '@reps/domain-strength/model';
import { exercisesText } from '@reps/app-core/strength';
import { pluralText, setsText, type StrengthContext } from './shared.tsx';
import './strength.css';

/** Monday first (1 Jan 2024 is a Monday): the short name is shown, the full name is the header's name (UIAC-SCR023-04). */
const WEEKDAYS = [1, 2, 3, 4, 5, 6, 7].map((d) => {
  const day = new Date(Date.UTC(2024, 0, d));
  const name = (weekday: 'short' | 'long') => new Intl.DateTimeFormat(LOCALE, { weekday, timeZone: 'UTC' }).format(day);
  return { short: name('short'), long: name('long') };
});

/** "7 decembrie": the day button's name within the shown month (UIAC-SCR023-01). */
function dayName(date: CivilDate): string {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  return new Intl.DateTimeFormat(LOCALE, { timeZone: 'UTC', day: 'numeric', month: 'long' }).format(
    new Date(Date.UTC(y, m - 1, d)),
  );
}

type Days = CalendarDay[] | 'loading' | 'offline' | 'failed' | 'truncated';

export function CalendarScreen({ ctx, month }: { ctx: StrengthContext; month: CivilMonth }): ReactElement {
  const { nav } = ctx;
  useDocumentTitle(t('calendar.title'));
  const go = (m: CivilMonth) => nav.calendar && nav.go(nav.calendar(m), { replace: true });

  return (
    <section className="strength">
      <div className="screen-header strength__header-lead">
        <HeroImage art="calendar" variant="thumb" />
        <div className="screen-header__text">
          <h1 tabIndex={-1} className="screen__title">
            {t('calendar.title')}
          </h1>
          <p className="strength__cue">{t('calendar.subtitle')}</p>
        </div>
      </div>
      <DateStepper mode="month" value={month} onChange={go} />
      {/* The stepper stays mounted across months, so it keeps focus and announces; the month below starts fresh. */}
      <MonthBody key={month} ctx={ctx} month={month} />
    </section>
  );
}

function MonthBody({ ctx, month }: { ctx: StrengthContext; month: CivilMonth }): ReactElement {
  const { data, nav, now, zone } = ctx;
  const [days, setDays] = useState<Days>('loading');
  const [attempt, setAttempt] = useState(0);
  const [chosen, setChosen] = useState<CivilDate | null>(null);
  const [sessions, setSessions] = useState<WorkoutSession[] | 'loading' | 'failed' | null>(null);
  const [dayAttempt, setDayAttempt] = useState(0);
  const today = civilDateAt(now(), zone);

  const openSeq = useRef(0);
  useEffect(
    () => () => {
      openSeq.current += 1;
    },
    [month],
  );

  useEffect(() => {
    let live = true;
    void data.calendarDays(month).then((r) => {
      if (!live) return;
      if (r.ok) return setDays(r.value);
      const { kind } = r.error;
      setDays(kind === 'offline' || kind === 'truncated' ? kind : 'failed');
    });
    return () => {
      live = false;
    };
  }, [data, month, attempt]);

  useEffect(() => {
    if (!chosen) return;
    let live = true;
    void data.listSessions(chosen, chosen).then((r) => live && setSessions(r.ok ? r.value : 'failed'));
    return () => {
      live = false;
    };
  }, [data, chosen, dayAttempt]);

  const counts = new Map(Array.isArray(days) ? days.map((d) => [d.date, d.sessionCount] as const) : []);
  const inMonth = Array.isArray(days) && days.some((d) => d.date >= `${month}-01` && d.date <= lastDayOf(month));
  // UI-D10: a date with exactly one session opens it; otherwise the date's sessions are listed (UIAC-SCR023-05).
  const open = async (date: CivilDate, count: number) => {
    const seq = ++openSeq.current;
    if (count === 1) {
      const found = await data.listSessions(date, date);
      // A later tap, another month or leaving the screen: this answer opens nothing.
      if (openSeq.current !== seq) return;
      const only = found.ok && found.value.length === 1 ? found.value[0] : undefined;
      if (only) return nav.go(nav.session(only.id));
    }
    // The shown day again: nothing would read it, so it must not go back to loading.
    if (date === chosen) return;
    setChosen(date);
    setSessions('loading');
  };

  return (
    <>
      {days === 'loading' ? <LoadingState rows={5} /> : null}
      {days === 'offline' || days === 'failed' ? (
        <ReadError
          text={t(days === 'offline' ? 'calendar.offlineNotLoaded' : 'calendar.loadFailed')}
          onRetry={() => {
            setDays('loading');
            setAttempt((n) => n + 1);
          }}
        />
      ) : null}
      {days === 'truncated' ? <ReadError text={t('state.truncated')} /> : null}
      {Array.isArray(days) ? (
        <div className="card">
          <table className="strength__calendar">
            <thead>
              <tr>
                {WEEKDAYS.map((w) => (
                  <th key={w.long} scope="col" aria-label={w.long}>
                    {w.short}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {monthGrid(month).map((week, i) => (
                <tr key={i}>
                  {week.map((date, j) => {
                    if (!date) return <td key={j} />;
                    const n = counts.get(date) ?? 0;
                    const label =
                      n > 0
                        ? pluralText(t('calendar.dayCount', { date: dayName(date), n: String(n) }), n)
                        : dayName(date);
                    const className = [
                      'strength__day',
                      n > 0 ? 'strength__day--marked' : '',
                      date === today ? 'strength__day--today' : '',
                    ]
                      .filter(Boolean)
                      .join(' ');
                    return (
                      <td key={j}>
                        <button
                          type="button"
                          className={className}
                          aria-label={label}
                          aria-pressed={chosen === date}
                          aria-current={date === today ? 'date' : undefined}
                          onClick={() => void open(date, n)}
                        >
                          {Number(date.slice(8))}
                          {n > 0 ? <span aria-hidden="true" className="strength__dot" /> : null}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      {Array.isArray(days) && !inMonth ? <EmptyState text={t('calendar.emptyMonth')} /> : null}
      {/* Mounted before a day is chosen, so the first choice is announced too. */}
      <section className="strength__chosen" aria-live="polite">
        {chosen ? (
          <>
            <h2>
              {Array.isArray(sessions) && sessions.length > 0
                ? pluralText(
                    t('calendar.dayCount', { date: formatCivilDate(chosen, 'long'), n: String(sessions.length) }),
                    sessions.length,
                  )
                : formatCivilDate(chosen, 'long')}
            </h2>
            {sessions === 'loading' ? <LoadingState rows={1} /> : null}
            {sessions === 'failed' ? (
              <ReadError
                text={t('calendar.dayFailed')}
                onRetry={() => {
                  setSessions('loading');
                  setDayAttempt((n) => n + 1);
                }}
              />
            ) : null}
            {Array.isArray(sessions) && sessions.length === 0 ? <p>{t('calendar.noLogged')}</p> : null}
            {Array.isArray(sessions) ? (
              <div className="card">
                <ul className="list">
                  {sessions.map((s) => (
                    <li key={s.id}>
                      <ListRow
                        icon="dumbbell"
                        to={nav.href(nav.session(s.id))}
                        title={s.routineName ?? sessionExerciseNames(s.sets)}
                        meta={[
                          s.routineName ? sessionExerciseNames(s.sets) : null,
                          exercisesText(s.sets),
                          setsText(s.sets.length),
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      />
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </>
        ) : null}
      </section>
    </>
  );
}
