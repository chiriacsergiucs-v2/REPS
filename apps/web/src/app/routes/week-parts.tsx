// The parts of the weekly summary shared by SCR-063 and the recall sheet (Task 222): the food and strength sections of
// one week, drawn from the two domains' week views. Not a route; no data is read here.
import { useId, type ReactElement, type ReactNode } from 'react';
import { LOCALE, t } from '@reps/i18n';
import { formatDayTotals, type WeekTotals } from '../../domains/food/index.ts';
import type { WeekSummary } from '../../domains/strength/index.ts';
import { EmptyState, LoadingState } from '../../ui-kit/index.ts';

const plurals = new Intl.PluralRules(LOCALE);
export function pluralText(text: string, count: number): string {
  const [one = '', few = '', other = ''] = text.split(' | ');
  const category = plurals.select(count);
  return category === 'one' ? one : category === 'few' ? few : other;
}
/** The week's lines as the day formatter reads them: one line per unit, kcal first, each total rounded once. */
export const weekLines = (week: WeekTotals) => formatDayTotals({ journalDate: week.weekStart, lines: week.lines });
export const count = (n: number): string => new Intl.NumberFormat(LOCALE).format(n);

export type Load<T> = { status: 'loading' } | { status: 'failed' } | { status: 'ready'; value: T };

function Section({ heading, children }: { heading: string; children: ReactNode }): ReactElement {
  const id = useId();
  return (
    <section className="weekly__section" aria-labelledby={id}>
      <h2 id={id}>{heading}</h2>
      {children}
    </section>
  );
}

export function FoodPart({ state }: { state: Load<WeekTotals> }): ReactElement {
  const heading = t('weekly.food.heading');
  if (state.status === 'loading') return <LoadingState rows={1} />;
  if (state.status === 'failed') {
    return (
      <Section heading={heading}>
        <p role="alert">{t('weekly.loadFailed')}</p>
      </Section>
    );
  }
  const lines = weekLines(state.value);
  return (
    <Section heading={heading}>
      {lines.length === 0 ? (
        <EmptyState text={t('weekly.food.empty')} />
      ) : (
        <ul>
          {lines.map((line) => (
            <li key={line.unit}>
              {t('weekly.food.line', {
                total: t('weekly.food.total', { value: line.displayTotal, unit: t(`food.unit.${line.unit}`) }),
                entries: pluralText(t('weekly.food.entries', { count: count(line.entryCount) }), line.entryCount),
              })}
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

export function StrengthPart({ state }: { state: Load<WeekSummary | null> }): ReactElement {
  const heading = t('weekly.strength.heading');
  if (state.status === 'loading') return <LoadingState rows={1} />;
  if (state.status === 'failed') {
    return (
      <Section heading={heading}>
        <p role="alert">{t('weekly.loadFailed')}</p>
      </Section>
    );
  }
  const week = state.value;
  return (
    <Section heading={heading}>
      {week === null || week.sessionCount === 0 ? (
        <EmptyState text={t('weekly.strength.empty')} />
      ) : (
        <ul>
          <li>{pluralText(t('weekly.strength.sessions', { count: count(week.sessionCount) }), week.sessionCount)}</li>
          <li>{pluralText(t('weekly.strength.sets', { count: count(week.setCount) }), week.setCount)}</li>
          <li>{pluralText(t('weekly.strength.reps', { count: count(week.repCount) }), week.repCount)}</li>
        </ul>
      )}
    </Section>
  );
}
