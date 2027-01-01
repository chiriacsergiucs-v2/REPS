// The single days of the shown week on SCR-063: food's daily totals and strength's daily set counts, as the database
// returned them. The device recomputes no total; a day with nothing has no row.
import { useEffect, useState, type ReactElement } from 'react';
import { LOCALE, pluralText, t } from '@reps/i18n';
import { addDays, type CivilDate } from '@reps/shared/time';
import { formatDayTotals, type FoodSeriesReads, type SeriesDay } from '../../domains/food/index.ts';
import type { StrengthDay, StrengthSeriesReads } from '../../domains/strength/index.ts';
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
