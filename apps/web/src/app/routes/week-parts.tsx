// The parts of the weekly summary shared by SCR-063 and the recall sheet (Task 222): the food and strength sections of
// one week, drawn from the two domains' week views. Not a route; no data is read here.
import { useId, type ReactElement, type ReactNode } from 'react';
import { formatCivilDate, LOCALE, pluralText, t } from '@reps/i18n';
import { addDays, type CivilDate } from '@reps/shared/time';
import { formatDayTotals, type WeekTotals } from '../../domains/food/index.ts';
import type { WeekSummary } from '../../domains/strength/index.ts';
import {
  EmptyState,
  Icon,
  type IconName,
  LoadingState,
  readFailureText,
  type Load,
  ReadError,
} from '../../ui-kit/index.ts';

/** The week's lines as the day formatter reads them: one line per unit, kcal first, each total rounded once. */
export const weekLines = (week: WeekTotals) => formatDayTotals({ journalDate: week.weekStart, lines: week.lines });
/** "2 dec. – 8 dec. 2026": the week that starts on `weekStart`, as the heading of the weekly views. */
export const weekRangeText = (weekStart: CivilDate): string =>
  t('weekly.range', {
    from: formatCivilDate(weekStart, 'dayMonth'),
    to: formatCivilDate(addDays(weekStart, 6), 'short'),
  });
const count = (n: number): string => new Intl.NumberFormat(LOCALE).format(n);

/** One food line of the week, as screen and picture both say it (A5-9: one wording, one edit). */
export const foodLineText = (line: ReturnType<typeof weekLines>[number]): string =>
  t('weekly.food.line', {
    total: t('weekly.food.total', { value: line.displayTotal, unit: t(`food.unit.${line.unit}`) }),
    entries: pluralText(t('weekly.food.entries', { count: count(line.entryCount) }), line.entryCount),
  });

/** The three strength lines of the week (sessions, sets, repetitions). */
export const strengthLineTexts = (week: WeekSummary): [string, string, string] => [
  pluralText(t('weekly.strength.sessions', { count: count(week.sessionCount) }), week.sessionCount),
  pluralText(t('weekly.strength.sets', { count: count(week.setCount) }), week.setCount),
  pluralText(t('weekly.strength.reps', { count: count(week.repCount) }), week.repCount),
];

function Section({
  heading,
  icon,
  badge,
  children,
}: {
  heading: string;
  icon: IconName;
  badge?: string;
  children: ReactNode;
}): ReactElement {
  const id = useId();
  const sectionClass = `card weekly__section weekly__section--${icon}`;
  return (
    <section className={sectionClass} aria-labelledby={id}>
      <div className="weekly__header">
        <span className="weekly__icon">
          <Icon name={icon} />
        </span>
        <h2 id={id}>{heading}</h2>
        {badge ? <span className="weekly__pill">{badge}</span> : null}
      </div>
      {children}
    </section>
  );
}

export function FoodPart({
  state,
  onRetry,
  days = null,
}: {
  state: Load<WeekTotals>;
  onRetry?: () => void;
  /** Rows of the single days, under the week's totals (SCR-063). */
  days?: ReactNode;
}): ReactElement {
  const heading = t('weekly.food.heading');
  if (state.status === 'loading') return <LoadingState rows={1} />;
  if (state.status === 'error') {
    return (
      <Section heading={heading} icon="utensils">
        <ReadError text={readFailureText(state.error, t('weekly.loadFailed'))} {...(onRetry ? { onRetry } : {})} />
      </Section>
    );
  }
  const lines = weekLines(state.value);
  return (
    <Section heading={heading} icon="utensils" badge={t('weekly.food.days')}>
      {lines.length === 0 ? (
        <EmptyState text={t('weekly.food.empty')} />
      ) : (
        <ul className="weekly__totals">
          {lines.map((line) => (
            <li key={line.unit}>{foodLineText(line)}</li>
          ))}
        </ul>
      )}
      {days}
    </Section>
  );
}

export function StrengthPart({
  state,
  onRetry,
  days = null,
}: {
  state: Load<WeekSummary | null>;
  onRetry?: () => void;
  /** Rows of the single days, under the week's counts (SCR-063). */
  days?: ReactNode;
}): ReactElement {
  const heading = t('weekly.strength.heading');
  if (state.status === 'loading') return <LoadingState rows={1} />;
  if (state.status === 'error') {
    return (
      <Section heading={heading} icon="dumbbell">
        <ReadError text={readFailureText(state.error, t('weekly.loadFailed'))} {...(onRetry ? { onRetry } : {})} />
      </Section>
    );
  }
  const week = state.value;
  return (
    <Section heading={heading} icon="dumbbell" badge={t('weekly.strength.done')}>
      {week === null || week.sessionCount === 0 ? (
        <EmptyState text={t('weekly.strength.empty')} />
      ) : (
        <ul className="weekly__totals weekly__totals--inline">
          {strengthLineTexts(week).map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      )}
      {days}
    </Section>
  );
}
