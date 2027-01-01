// The single days of the shown week on SCR-063: food's daily totals and strength's daily set counts, as the database
// returned them. The device recomputes no total; a day with nothing has no row.
import { useEffect, useState, type ReactElement } from 'react';
import { LOCALE, pluralText, t } from '@reps/i18n';
import { addDays, type CivilDate } from '@reps/shared/time';
import { formatDayTotals, type FoodSeriesReads, type SeriesDay } from '../../domains/food/index.ts';
import type { StrengthData, StrengthDay, StrengthSeriesReads, WorkoutSession } from '../../domains/strength/index.ts';
import { readFailureText, ReadError, type Load } from '../../ui-kit/index.ts';

const dayName = (date: CivilDate): string => {
  const name = new Intl.DateTimeFormat(LOCALE, { timeZone: 'UTC', weekday: 'long' }).format(
    new Date(`${date}T00:00:00Z`),
  );
  return name.charAt(0).toLocaleUpperCase(LOCALE) + name.slice(1);
};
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
  row: (day: T) => { date: CivilDate; text: string };
}): ReactElement | null {
  if (load.status === 'loading') return null;
  if (load.status === 'error') {
    return <ReadError text={readFailureText(load.error, t('weekly.loadFailed'))} onRetry={onRetry} />;
  }
  if (load.value.length === 0) return null;
  return (
    <ul className="weekly__days">
      {load.value.map(row).map(({ date, text }) => (
        <li key={date}>
          <span>{dayName(date)}</span>
          <span>{text}</span>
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
        text: formatDayTotals(day.totals)
          .map((line) =>
            t('weekly.food.line', {
              total: `${line.displayTotal} ${t(`food.unit.${line.unit}`)}`,
              entries: pluralText(t('weekly.food.entries', { count: number(line.entryCount) }), line.entryCount),
            }),
          )
          .join(' · '),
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
        text: pluralText(t('weekly.strength.sets', { count: number(day.setCount) }), day.setCount),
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
    <ul className="weekly__days">
      {[...sessions.value]
        .sort((a, b) => a.sessionDate.localeCompare(b.sessionDate))
        .map((s) => (
          <li key={s.id}>
            <span>{sessionTitle(s.sessionDate, s.routineName)}</span>
            <span>{sessionStats(s)}</span>
          </li>
        ))}
    </ul>
  );
}

const sessionTitle = (date: CivilDate, name: string | null | undefined): string =>
  name ? t('weekly.session.title', { day: dayName(date), name }) : dayName(date);

function sessionStats(s: WorkoutSession): string {
  const reps = s.sets.reduce((sum, set) => sum + Number(set.reps), 0);
  return [
    pluralText(t('weekly.strength.sets', { count: number(s.sets.length) }), s.sets.length),
    pluralText(t('weekly.session.reps', { count: number(reps) }), reps),
    s.durationSeconds ? t('weekly.session.minutes', { count: number(Math.round(s.durationSeconds / 60)) }) : null,
  ]
    .filter(Boolean)
    .join(' · ');
}
