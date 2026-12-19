// SCR-063 Weekly summary (RT-39; Task 221, PF-052, Epic 145): the athlete's own week, Monday to Sunday (D-334, Question
// 116), composed in the app layer from two domain indexes: food's `food_week_totals` and strength's
// `strength_week_summary`. Neither domain imports the other (UI-D02, EN-3). Owner-only: both views filter on the
// caller; there is no trainer view and no recall sheet.
// It shows only what the two views provide: the energy total and entry count per unit, and the session, set and rep
// counts. Averages and macros against the target, adherence days, the weight trend and a training volume need data
// the views do not give; they are recorded on the task, not drawn here.
import { useEffect, useId, useMemo, useState, type ReactElement, type ReactNode } from 'react';
import { formatCivilDate, LOCALE, t } from '@reps/i18n';
import { addDays, civilDateAt, type CivilDate } from '@reps/shared/time';
import { foodWeekReads, formatDayTotals, type FoodWeekReads, type WeekTotals } from '../../domains/food/index.ts';
import { strengthWeekReads, type StrengthWeekReads, type WeekSummary } from '../../domains/strength/index.ts';
import { Button, EmptyState, LoadingState } from '../../ui-kit/index.ts';
import { BackButton } from '../BackButton.tsx';
import { ScreenTitle } from '../ScreenTitle.tsx';
import { deviceZone } from '../context-strength.ts';
import { useServices } from '../services.tsx';
import { mondayOf } from '../week.ts';
import { saveSummaryPicture } from './summary-picture.ts';

export { mondayOf };

const plurals = new Intl.PluralRules(LOCALE);
function pluralText(text: string, count: number): string {
  const [one = '', few = '', other = ''] = text.split(' | ');
  const category = plurals.select(count);
  return category === 'one' ? one : category === 'few' ? few : other;
}
/** The week's lines as the day formatter reads them: one line per unit, kcal first, each total rounded once. */
const weekLines = (week: WeekTotals) => formatDayTotals({ journalDate: week.weekStart, lines: week.lines });
const count = (n: number): string => new Intl.NumberFormat(LOCALE).format(n);

type Load<T> = { status: 'loading' } | { status: 'failed' } | { status: 'ready'; value: T };

function Section({ heading, children }: { heading: string; children: ReactNode }): ReactElement {
  const id = useId();
  return (
    <section className="weekly__section" aria-labelledby={id}>
      <h2 id={id}>{heading}</h2>
      {children}
    </section>
  );
}

function FoodPart({ state }: { state: Load<WeekTotals> }): ReactElement {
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

function StrengthPart({ state }: { state: Load<WeekSummary | null> }): ReactElement {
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

export interface WeeklySummaryProps {
  food?: FoodWeekReads;
  strength?: StrengthWeekReads;
}

export function WeeklySummary({
  food = foodWeekReads,
  strength = strengthWeekReads,
}: WeeklySummaryProps): ReactElement {
  const { now, data } = useServices();
  const thisWeek = useMemo(() => mondayOf(civilDateAt(now(), data.zone ?? deviceZone())), [now, data]);
  const [weekStart, setWeekStart] = useState<CivilDate>(thisWeek);
  const [foodState, setFoodState] = useState<Load<WeekTotals>>({ status: 'loading' });
  const [strengthState, setStrengthState] = useState<Load<WeekSummary | null>>({ status: 'loading' });
  const [pictureNote, setPictureNote] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    void food.getWeekTotals(weekStart).then((r) => {
      if (live) setFoodState(r.ok ? { status: 'ready', value: r.value } : { status: 'failed' });
    });
    void strength.getWeekSummary(weekStart).then((r) => {
      if (live) setStrengthState(r.ok ? { status: 'ready', value: r.value } : { status: 'failed' });
    });
    return () => {
      live = false;
    };
  }, [food, strength, weekStart]);

  const goTo = (week: CivilDate): void => {
    setFoodState({ status: 'loading' });
    setStrengthState({ status: 'loading' });
    setWeekStart(week);
  };
  const noData =
    foodState.status === 'ready' &&
    strengthState.status === 'ready' &&
    weekLines(foodState.value).length === 0 &&
    (strengthState.value === null || strengthState.value.sessionCount === 0);
  const range = t('weekly.range', {
    from: formatCivilDate(weekStart, 'dayMonth'),
    to: formatCivilDate(addDays(weekStart, 6), 'short'),
  });
  const pictureLines = (): string[] => {
    const lines: string[] = [];
    if (foodState.status === 'ready') {
      for (const line of weekLines(foodState.value)) {
        lines.push(
          t('weekly.food.line', {
            total: t('weekly.food.total', { value: line.displayTotal, unit: t(`food.unit.${line.unit}`) }),
            entries: pluralText(t('weekly.food.entries', { count: count(line.entryCount) }), line.entryCount),
          }),
        );
      }
    }
    if (strengthState.status === 'ready' && strengthState.value !== null && strengthState.value.sessionCount > 0) {
      const week = strengthState.value;
      lines.push(
        pluralText(t('weekly.strength.sessions', { count: count(week.sessionCount) }), week.sessionCount),
        pluralText(t('weekly.strength.sets', { count: count(week.setCount) }), week.setCount),
        pluralText(t('weekly.strength.reps', { count: count(week.repCount) }), week.repCount),
      );
    }
    return lines;
  };
  const savePicture = (): void => {
    setPictureNote(null);
    void saveSummaryPicture({
      title: t('weekly.title'),
      range,
      lines: pictureLines(),
      fileName: t('weekly.picture.file'),
    }).then((r) => {
      setPictureNote(
        !r.ok
          ? t('weekly.picture.failed')
          : r.how === 'cancelled'
            ? null
            : t(r.how === 'shared' ? 'weekly.picture.shared' : 'weekly.picture.downloaded'),
      );
    });
  };

  return (
    <section className="weekly">
      <BackButton />
      <ScreenTitle>{t('weekly.title')}</ScreenTitle>
      <p>{t('weekly.intro')}</p>
      <nav aria-label={t('weekly.title')} className="weekly__nav">
        <Button variant="secondary" icon="chevron-left" onPress={() => goTo(addDays(weekStart, -7))}>
          {t('weekly.previous')}
        </Button>
        <Button
          variant="secondary"
          onPress={() => goTo(addDays(weekStart, 7))}
          {...(weekStart >= thisWeek ? { blockedReason: t('weekly.thisWeek') } : {})}
        >
          {t('weekly.next')}
        </Button>
      </nav>
      <p aria-live="polite" className="weekly__range">
        {range}
      </p>
      {noData ? <EmptyState text={t('weekly.empty')} /> : null}
      {noData ? null : (
        <>
          <FoodPart state={foodState} />
          <StrengthPart state={strengthState} />
          {foodState.status === 'ready' && strengthState.status === 'ready' ? (
            <Button variant="secondary" onPress={savePicture}>
              {t('weekly.picture.save')}
            </Button>
          ) : null}
          <p aria-live="polite">{pictureNote}</p>
        </>
      )}
    </section>
  );
}
