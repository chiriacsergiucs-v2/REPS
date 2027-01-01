// SCR-065 History (RT-41; Task 218, PF-051, Epic 144): the athlete's own food and workout history over 7, 30 or 90 days
// (Question 111: the ranges), composed in the app layer from two domain indexes: food's `food_daily_series` and
// strength's session list, drawn with the LineChart component (Task 217), each with its text table. Neither domain
// imports the other (UI-D02, EN-3). Owner-only: both reads filter on the caller; no trainer view (Question 67), no body
// series, no goal overlay. The device recomputes no total: it draws what the database returned. The food trend needs
// food logged on at least 5 of the last 7 days of the range, else it says there is not enough data (Question 111).
// Not built: the weight trend (an exponential moving average, Question 111): there is no body-weight source in the
// repository and the task excludes a body series.
import { useEffect, useState, type ReactElement } from 'react';
import { formatCivilDate, t, type MessageKey } from '@reps/i18n';
import { addDays, type CivilDate } from '@reps/shared/time';
import {
  enoughFoodData,
  foodSeriesReads,
  HISTORY_RANGES,
  type FoodSeriesReads,
  type HistoryRange,
  type SeriesDay,
} from '../../domains/food/index.ts';
import { strengthSeriesReads, type StrengthDay, type StrengthSeriesReads } from '../../domains/strength/index.ts';
import {
  ChoiceGroup,
  EmptyState,
  HeroImage,
  LineChart,
  LoadingState,
  type ChartPoint,
  type Load,
  ReadError,
  ScreenTitle,
} from '../../ui-kit/index.ts';
import { BackButton } from '../BackButton.tsx';
import { useRouter } from '../router.tsx';
import { useServices } from '../services.tsx';
import { useToday } from '../use-today.ts';

const RANGE_PARAM = 'zile';

const RANGE_KEY = {
  7: 'charts.range.7',
  30: 'charts.range.30',
  90: 'charts.range.90',
} as const satisfies Record<HistoryRange, MessageKey>;

/** The chosen period as the chart's horizontal axis. */
const chartRange = (from: CivilDate, to: CivilDate) => ({
  from,
  to,
  fromLabel: formatCivilDate(from, 'dayMonth'),
  toLabel: formatCivilDate(to, 'dayMonth'),
});

function FoodPart(props: {
  state: Load<SeriesDay[]>;
  from: CivilDate;
  to: CivilDate;
  onRetry: () => void;
}): ReactElement {
  const { state, from, to, onRetry } = props;
  const heading = t('charts.food.heading');
  if (state.status === 'loading') return <LoadingState rows={1} />;
  if (state.status === 'error') {
    return (
      <section className="history__part" aria-label={heading}>
        <h2>{heading}</h2>
        <ReadError text={t('charts.loadFailed')} onRetry={onRetry} />
      </section>
    );
  }
  const days = state.value;
  const units = (['kcal', 'kJ'] as const).filter((unit) =>
    days.some((d) => d.totals.lines.some((l) => l.unit === unit)),
  );
  return (
    <section className="history__part" aria-label={heading}>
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
              ? [
                  {
                    label: formatCivilDate(d.totals.journalDate, 'dayMonth'),
                    date: d.totals.journalDate,
                    value: Number(line.totalUnrounded),
                  },
                ]
              : [];
          });
          return (
            <div key={unit} className="card history__chart">
              <span className="history__total">{t(`food.unit.${unit}`)}</span>
              <LineChart
                title={t('charts.food.title')}
                xLabel={t('charts.x')}
                yLabel={t('charts.food.y', { unit: t(`food.unit.${unit}`) })}
                points={points}
                range={chartRange(from, to)}
                area
                weekdayTicks
              />
            </div>
          );
        })
      )}
    </section>
  );
}

function StrengthPart(props: {
  state: Load<StrengthDay[]>;
  from: CivilDate;
  to: CivilDate;
  onRetry: () => void;
}): ReactElement {
  const { state, from, to, onRetry } = props;
  const heading = t('charts.strength.heading');
  if (state.status === 'loading') return <LoadingState rows={1} />;
  if (state.status === 'error') {
    return (
      <section className="history__part" aria-label={heading}>
        <h2>{heading}</h2>
        <ReadError text={t('charts.loadFailed')} onRetry={onRetry} />
      </section>
    );
  }
  const points: ChartPoint[] = state.value.map((d) => ({
    label: formatCivilDate(d.sessionDate, 'dayMonth'),
    date: d.sessionDate,
    value: d.setCount,
  }));
  return (
    <section className="history__part" aria-label={heading}>
      <h2>{heading}</h2>
      {points.length === 0 ? (
        <EmptyState text={t('charts.strength.empty')} />
      ) : (
        <div className="card history__chart">
          <span className="history__total history__total--fresh">
            {t('charts.total', { count: String(points.reduce((sum, p) => sum + p.value, 0)) })}
          </span>
          <LineChart
            title={t('charts.strength.title')}
            xLabel={t('charts.x')}
            yLabel={t('charts.strength.y')}
            points={points}
            range={chartRange(from, to)}
            area
            weekdayTicks
          />
        </div>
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
  const today = useToday(now, data.zone);
  const { path, search, navigate } = useRouter();
  const asked = new URLSearchParams(search).get(RANGE_PARAM);
  const range: HistoryRange = HISTORY_RANGES.find((days) => String(days) === asked) ?? 7;
  const [foodState, setFoodState] = useState<Load<SeriesDay[]>>({ status: 'loading' });
  const [strengthState, setStrengthState] = useState<Load<StrengthDay[]>>({ status: 'loading' });
  const from = addDays(today, -(range - 1));
  // Raised by a retry: both series are read again, the failed part shows loading meanwhile.
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    void food.getDailySeries(from, today).then((r) => {
      if (live) setFoodState(r.ok ? { status: 'ready', value: r.value } : { status: 'error', error: r.error });
    });
    void strength.getDailySeries(from, today).then((r) => {
      if (live) setStrengthState(r.ok ? { status: 'ready', value: r.value } : { status: 'error', error: r.error });
    });
    return () => {
      live = false;
    };
  }, [food, strength, from, today, attempt]);

  const choose = (next: HistoryRange): void => {
    // The shown range again reads nothing, so it must not go back to loading.
    if (next === range) return;
    setFoodState({ status: 'loading' });
    setStrengthState({ status: 'loading' });
    navigate(`${path}?${RANGE_PARAM}=${next}`, { replace: true });
  };

  return (
    <section className="history">
      <BackButton />
      <div className="card history__head">
        <HeroImage art="istoric" variant="banner" />
        <ScreenTitle>{t('charts.title')}</ScreenTitle>
        <p>{t('charts.intro')}</p>
      </div>
      <ChoiceGroup
        appearance="chips"
        legend={t('charts.range')}
        value={String(range)}
        options={HISTORY_RANGES.map((days) => ({ value: String(days), label: t(RANGE_KEY[days]) }))}
        onChange={(days) => choose(Number(days) as HistoryRange)}
      />
      <p aria-live="polite" className="history__period">
        {t('charts.period', { from: formatCivilDate(from, 'short'), to: formatCivilDate(today, 'short') })}
      </p>
      <FoodPart
        state={foodState}
        from={from}
        to={today}
        onRetry={() => {
          setFoodState({ status: 'loading' });
          setAttempt((n) => n + 1);
        }}
      />
      <StrengthPart
        state={strengthState}
        from={from}
        to={today}
        onRetry={() => {
          setStrengthState({ status: 'loading' });
          setAttempt((n) => n + 1);
        }}
      />
    </section>
  );
}
