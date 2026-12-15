// SCR-023 Calendar (F-045; screens.md): a Monday-first month grid that marks the dates with at least one confirmed, live
// session of the owner (BR-042), and the sessions of a chosen date. Drafts are never marked (AC-F045-04); the counts
// come from the owner-only view `strength_calendar_days` (D-409). Each marked day is a button with its count as text.
import { useEffect, useState, type ReactElement } from 'react';
import { formatCivilDate, LOCALE, t } from '../../../platform/i18n/index.ts';
import type { CivilDate, CivilMonth } from '../../../shared/time.ts';
import { civilDateAt } from '../../../shared/time.ts';
import { DateStepper, EmptyState, ErrorState, ListRow, LoadingState } from '../../../ui-kit/index.ts';
import { lastDayOf, monthGrid, type CalendarDay, type WorkoutSession } from '../model/index.ts';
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

export function CalendarScreen({ ctx, month }: { ctx: StrengthContext; month: CivilMonth }): ReactElement {
  const { data, nav, now, zone } = ctx;
  const [days, setDays] = useState<CalendarDay[] | 'loading' | 'failed'>('loading');
  const [chosen, setChosen] = useState<CivilDate | null>(null);
  const [sessions, setSessions] = useState<WorkoutSession[] | 'loading' | null>(null);
  const [attempt, setAttempt] = useState(0);
  const today = civilDateAt(now(), zone);

  useEffect(() => {
    let live = true;
    void data.calendarDays().then((r) => live && setDays(r.ok ? r.value : 'failed'));
    return () => {
      live = false;
    };
  }, [data, attempt]);

  useEffect(() => {
    if (!chosen) return;
    let live = true;
    void data.listSessions(chosen, chosen).then((r) => live && setSessions(r.ok ? r.value : []));
    return () => {
      live = false;
    };
  }, [data, chosen]);

  const counts = new Map(Array.isArray(days) ? days.map((d) => [d.date, d.sessionCount] as const) : []);
  const inMonth = Array.isArray(days) && days.some((d) => d.date >= `${month}-01` && d.date <= lastDayOf(month));
  // UI-D10: a date with exactly one session opens it; otherwise the date's sessions are listed (UIAC-SCR023-05).
  const open = async (date: CivilDate, count: number) => {
    if (count === 1) {
      const found = await data.listSessions(date, date);
      const only = found.ok && found.value.length === 1 ? found.value[0] : undefined;
      if (only) return nav.go(nav.session(only.id));
    }
    setChosen(date);
    setSessions('loading');
  };
  const go = (m: CivilMonth) => nav.calendar && nav.go(nav.calendar(m), { replace: true });

  return (
    <section className="strength strength--wide">
      <h1 tabIndex={-1} className="screen__title">
        {t('calendar.title')}
      </h1>
      <DateStepper mode="month" value={month} onChange={go} />
      {days === 'loading' ? (
        <div className="strength__calendar-skeleton" role="status">
          <span className="visually-hidden">{t('state.loading')}</span>
          {Array.from({ length: 42 }, (_, i) => (
            <span key={i} className="skeleton" aria-hidden="true" />
          ))}
        </div>
      ) : null}
      {days === 'failed' ? (
        <ErrorState
          text={t('calendar.offlineNotLoaded')}
          onRetry={() => {
            setDays('loading');
            setAttempt((n) => n + 1);
          }}
        />
      ) : null}
      <div className="strength__calendar-layout">
        {Array.isArray(days) ? (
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
                          onClick={() => void open(date, n)}
                        >
                          <span className="num">{Number(date.slice(8))}</span>
                          {n > 0 ? (
                            <span aria-hidden="true" className="strength__count num">
                              {n}
                            </span>
                          ) : null}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        ) : null}
        <div className="strength__day-panel">
          {Array.isArray(days) && !inMonth ? <EmptyState text={t('calendar.emptyMonth')} /> : null}
          {chosen ? (
            <section aria-live="polite">
              <h2>{formatCivilDate(chosen, 'long')}</h2>
              {sessions === 'loading' ? <LoadingState rows={1} /> : null}
              {Array.isArray(sessions) && sessions.length === 0 ? <p>{t('calendar.noLogged')}</p> : null}
              {Array.isArray(sessions) ? (
                <ul className="strength__list">
                  {sessions.map((s) => (
                    <li key={s.id}>
                      <ListRow
                        to={nav.href(nav.session(s.id))}
                        title={[...new Set(s.sets.map((x) => x.exerciseName))].join(', ')}
                        meta={setsText(s.sets.length)}
                      />
                    </li>
                  ))}
                </ul>
              ) : null}
            </section>
          ) : null}
        </div>
      </div>
    </section>
  );
}
