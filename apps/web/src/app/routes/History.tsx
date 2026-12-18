// SCR-065 History (RT-41; Task 218, PF-051, Epic 144): the athlete's own food and workout history over 7, 30 or 90 days
// (Question 111: the ranges), composed in the app layer from two domain indexes: food's `food_daily_series` and
// strength's session list, drawn with the LineChart component (Task 217), each with its text table. Neither domain
// imports the other (UI-D02, EN-3). Owner-only: both reads filter on the caller; no trainer view (Question 67), no body
// series, no goal overlay. The device recomputes no total: it draws what the database returned. The food trend needs
// food logged on at least 5 of the last 7 days of the range, else it says there is not enough data (Question 111).
// Not built: the weight trend (an exponential moving average, Question 111): there is no body-weight source in the
// repository and the task excludes a body series.
import { useEffect, useMemo, useState, type ReactElement } from 'react';
import { formatCivilDate, t, type MessageKey } from '@reps/i18n';
import { addDays, civilDateAt, type CivilDate } from '@reps/shared/time';
import { foodSeriesReads, type FoodSeriesReads, type SeriesDay } from '../../domains/food/index.ts';
import { strengthSeriesReads, type StrengthDay, type StrengthSeriesReads } from '../../domains/strength/index.ts';
import { Button, EmptyState, LineChart, LoadingState, type ChartPoint } from '../../ui-kit/index.ts';
import { BackButton } from '../BackButton.tsx';
import { ScreenTitle } from '../ScreenTitle.tsx';
import { deviceZone } from '../context-strength.ts';
import { useServices } from '../services.tsx';

export const HISTORY_RANGES = [7, 30, 90] as const;
export type HistoryRange = (typeof HISTORY_RANGES)[number];
const RANGE_KEY = {
  7: 'charts.range.7',
  30: 'charts.range.30',
  90: 'charts.range.90',
} as const satisfies Record<HistoryRange, MessageKey>;

/** Food is logged on at least 5 of the last 7 days of the window (Question 111); fewer is "not enough data". */
export const MIN_LOGGED_DAYS = 5;
export function enoughFoodData(days: ReadonlyArray<SeriesDay>, to: CivilDate): boolean {
  const first = addDays(to, -6);
  const logged = new Set(days.filter((d) => d.totals.lines.length > 0).map((d) => d.totals.journalDate));
  let count = 0;
  for (let i = 0; i < 7; i += 1) if (logged.has(addDays(first, i))) count += 1;
  return count >= MIN_LOGGED_DAYS;
}

type Load<T> = { status: 'loading' } | { status: 'failed' } | { status: 'ready'; value: T };

function FoodPart({ state, to }: { state: Load<SeriesDay[]>; to: CivilDate }): ReactElement {
  const heading = t('charts.food.heading');
  if (state.status === 'loading') return <LoadingState rows={1} />;
  if (state.status === 'failed') {
    return (
      <section aria-label={heading}>
        <h2>{heading}</h2>
        <p role="alert">{t('charts.loadFailed')}</p>
      </section>
    );
  }
  const days = state.value;
  const units = (['kcal', 'kJ'] as const).filter((unit) =>
    days.some((d) => d.totals.lines.some((l) => l.unit === unit)),
  );
  return (
    <section aria-label={heading}>
      <h2>{heading}</h2>
      {units.length === 0 ? (
        <EmptyState text={t('charts.food.empty')} />
      ) : !enoughFoodData(days, to) ? (
        <p role="status">{t('charts.food.notEnough')}</p>
      ) : (
        units.map((unit) => {
          const points: ChartPoint[] = days.flatMap((d) => {
            const line = d.totals.lines.find((l) => l.unit === unit);
            return line
              ? [{ label: formatCivilDate(d.totals.journalDate, 'dayMonth'), value: Number(line.totalUnrounded) }]
              : [];
          });
          return (
            <LineChart
              key={unit}
              title={t('charts.food.title')}
              xLabel={t('charts.x')}
              yLabel={t('charts.food.y', { unit: t(`food.unit.${unit}`) })}
              points={points}
            />
          );
        })
      )}
    </section>
  );
}

function StrengthPart({ state }: { state: Load<StrengthDay[]> }): ReactElement {
  const heading = t('charts.strength.heading');
  if (state.status === 'loading') return <LoadingState rows={1} />;
  if (state.status === 'failed') {
    return (
      <section aria-label={heading}>
        <h2>{heading}</h2>
        <p role="alert">{t('charts.loadFailed')}</p>
      </section>
    );
  }
  const points: ChartPoint[] = state.value.map((d) => ({
    label: formatCivilDate(d.sessionDate, 'dayMonth'),
    value: d.setCount,
  }));
  return (
    <section aria-label={heading}>
      <h2>{heading}</h2>
      {points.length === 0 ? (
        <EmptyState text={t('charts.strength.empty')} />
      ) : (
        <LineChart
          title={t('charts.strength.title')}
          xLabel={t('charts.x')}
          yLabel={t('charts.strength.y')}
          points={points}
        />
      )}
    </section>
  );
}

export interface HistoryProps {
  food?: FoodSeriesReads;
  strength?: StrengthSeriesReads;
}

export function History({ food = foodSeriesReads, strength = strengthSeriesReads }: HistoryProps): ReactElement {
  const { now, data } = useServices();
  const today = useMemo(() => civilDateAt(now(), data.zone ?? deviceZone()), [now, data]);
  const [range, setRange] = useState<HistoryRange>(7);
  const [foodState, setFoodState] = useState<Load<SeriesDay[]>>({ status: 'loading' });
  const [strengthState, setStrengthState] = useState<Load<StrengthDay[]>>({ status: 'loading' });
  const from = addDays(today, -(range - 1));

  useEffect(() => {
    let live = true;
    void food.getDailySeries(from, today).then((r) => {
      if (live) setFoodState(r.ok ? { status: 'ready', value: r.value } : { status: 'failed' });
    });
    void strength.getDailySeries(from, today).then((r) => {
      if (live) setStrengthState(r.ok ? { status: 'ready', value: r.value } : { status: 'failed' });
    });
    return () => {
      live = false;
    };
  }, [food, strength, from, today]);

  const choose = (next: HistoryRange): void => {
    setFoodState({ status: 'loading' });
    setStrengthState({ status: 'loading' });
    setRange(next);
  };

  return (
    <section className="history">
      <BackButton />
      <ScreenTitle>{t('charts.title')}</ScreenTitle>
      <p>{t('charts.intro')}</p>
      <nav aria-label={t('charts.range')} className="history__range">
        {HISTORY_RANGES.map((days) => (
          <Button key={days} variant={days === range ? 'primary' : 'secondary'} onPress={() => choose(days)}>
            {t(RANGE_KEY[days])}
          </Button>
        ))}
      </nav>
      <p aria-live="polite">
        {t('charts.period', { from: formatCivilDate(from, 'short'), to: formatCivilDate(today, 'short') })}
      </p>
      <FoodPart state={foodState} to={today} />
      <StrengthPart state={strengthState} />
    </section>
  );
}
