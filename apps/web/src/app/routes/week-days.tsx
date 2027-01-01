// The single days of the shown week on SCR-063: food's daily totals and strength's daily set counts, as the database
// returned them. The device recomputes no total; a day with nothing has no row.
import { weekDayName, weekSessionStats, weekSessionTitle } from '@reps/app-core/strength';
import { Fragment, useEffect, useState, type ReactElement, type ReactNode } from 'react';
import { LOCALE, pluralText, t } from '@reps/i18n';
import { addDays, type CivilDate } from '@reps/shared/time';
import { formatDayTotals, type FoodSeriesReads, type SeriesDay } from '../../domains/food/index.ts';
import type { StrengthData, StrengthDay, StrengthSeriesReads, WorkoutSession } from '../../domains/strength/index.ts';
import { Icon, readFailureText, ReadError, type Load } from '../../ui-kit/index.ts';

const number = (n: number): string => new Intl.NumberFormat(LOCALE).format(n);

function useDays<T>(
  read: (from: CivilDate, to: CivilDate) => Promise<{ ok: true; value: T[] } | { ok: false; error: unknown }>,
  weekStart: CivilDate,
): [Load<T[]>, () => void] {
  const [attempt, setAttempt] = useState(0);
  const key = `${weekStart}|${attempt}`;
  const [answer, setAnswer] = useState<{ key: string; load: Load<T[]> } | null>(null);
  useEffect(() => {
    let live = true;
    void read(weekStart, addDays(weekStart, 6)).then((r) => {
      if (!live) return;
      setAnswer({
        key,
        load: r.ok ? { status: 'ready', value: r.value } : ({ status: 'error', error: r.error } as Load<T[]>),
      });
    });
    return () => {
      live = false;
    };
  }, [read, weekStart, key]);
  // The rows of another week never show while this one is read.
  return [answer?.key === key ? answer.load : { status: 'loading' }, () => setAttempt((n) => n + 1)];
}

function Rows<T>({
  load,
  onRetry,
  row,
}: {
  load: Load<T[]>;
  onRetry: () => void;
  row: (day: T) => { date: CivilDate; content: ReactNode };
}): ReactElement | null {
  if (load.status === 'loading') return null;
  if (load.status === 'error') {
    return <ReadError text={readFailureText(load.error, t('weekly.loadFailed'))} onRetry={onRetry} />;
  }
  if (load.value.length === 0) return null;
  return (
    <ul className="weekly__days">
      {load.value.map(row).map(({ date, content }) => (
        <li key={date}>
          <span className="weekly__day">{weekDayName(date)}</span>
          <span>{content}</span>
        </li>
      ))}
    </ul>
  );
}

export function FoodDays({ reads, weekStart }: { reads: FoodSeriesReads; weekStart: CivilDate }): ReactElement {
  const [load, retry] = useDays<SeriesDay>(reads.getDailySeries, weekStart);
  return (
    <Rows
      load={load}
      onRetry={retry}
      row={(day) => ({
        date: day.totals.journalDate,
        content: formatDayTotals(day.totals).map((line, i) => (
          <Fragment key={line.unit}>
            {i > 0 ? ' · ' : null}
            <strong>{[line.displayTotal, t(`food.unit.${line.unit}`)].join(' ')}</strong>
            <span className="weekly__meta">
              {['', pluralText(t('weekly.food.entries', { count: number(line.entryCount) }), line.entryCount)].join(
                ' · ',
              )}
            </span>
          </Fragment>
        )),
      })}
    />
  );
}

export function StrengthDays({ reads, weekStart }: { reads: StrengthSeriesReads; weekStart: CivilDate }): ReactElement {
  const [load, retry] = useDays<StrengthDay>(reads.getDailySeries, weekStart);
  return (
    <Rows
      load={load}
      onRetry={retry}
      row={(day) => ({
        date: day.sessionDate,
        content: pluralText(t('weekly.strength.sets', { count: number(day.setCount) }), day.setCount),
      })}
    />
  );
}

/** The week's sessions by name, sets, repetitions and minutes; the daily set counts while there is none to list. */
export function StrengthSessions({
  data,
  weekStart,
  fallback,
}: {
  data: Pick<StrengthData, 'listSessions'> | undefined;
  weekStart: CivilDate;
  fallback: ReactElement;
}): ReactElement {
  const [sessions, setSessions] = useState<{ key: CivilDate; value: WorkoutSession[] } | null>(null);
  useEffect(() => {
    let live = true;
    void data?.listSessions(weekStart, addDays(weekStart, 6)).then((r) => {
      if (live && r.ok) setSessions({ key: weekStart, value: r.value });
    });
    return () => {
      live = false;
    };
  }, [data, weekStart]);
  if (sessions?.key !== weekStart || sessions.value.length === 0) return fallback;
  return (
    <ul className="weekly__days weekly__sessions">
      {[...sessions.value]
        .sort((a, b) => a.sessionDate.localeCompare(b.sessionDate))
        .map((s) => (
          <li key={s.id}>
            <span className="weekly__session">
              <strong>{weekSessionTitle(s.sessionDate, s.routineName)}</strong>
              <span className="weekly__meta">{weekSessionStats(s)}</span>
            </span>
            <Icon name="check" />
          </li>
        ))}
    </ul>
  );
}
