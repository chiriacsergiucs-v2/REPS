// SCR-098 Insights and long-term trend analysis (Task 133, F-125; drawing UI-174): the energy and the protein of the last
// 7, 30 or 90 days (owner answer to Question 111) or one year (audit N57, the drawing's "1 an") with the moving average of the
// trend model (Task 132), a sparkline and a table of the same numbers. The totals come from the database and are never
// recomputed; kcal and kJ stay apart (D-302). Fewer than 5 of the last 7 days logged reads "not enough data".
// Not shown, because no rule or read defines them: the drawing's change against the previous period and its weekly
// protein averages (the protein follows the same daily moving average). Owner-only, no trainer view.
import { useEffect, useState, type ReactElement } from 'react';
import { formatCivilDate, pluralText, t, type MessageKey } from '@reps/i18n';
import { tTrends } from '@reps/i18n/trends';
import {
  enoughFoodData,
  readFoodTrend,
  TREND_RANGES,
  type FoodSeriesReads,
  type SeriesReadError,
  type Trend,
  type TrendMeasure,
  type TrendRange,
} from '@reps/domain-food';
import { formatAmount, formatEnergy } from '@reps/domain-food/model';
import type { Decimal } from '@reps/shared/decimal';
import { ok, type Result } from '@reps/shared/result';
import { addDays, type CivilDate } from '@reps/shared/time';
import {
  Button,
  Card,
  Chip,
  EmptyState,
  LoadingState,
  ProgressRing,
  readFailureText,
  StatTile,
  useDocumentTitle,
} from '../../../ui-kit/index.ts';
import { Sparkline } from './Sparkline.tsx';
import './food.css';

const RANGE_KEY = {
  7: 'charts.range.7',
  30: 'charts.range.30',
  90: 'charts.range.90',
} as const satisfies Record<Exclude<TrendRange, 365>, MessageKey>;

const rangeText = (days: TrendRange): string => (days === 365 ? tTrends('food.trends.year') : t(RANGE_KEY[days]));

type Points = Extract<Trend, { kind: 'trend' }>['points'];
type Loaded = { kcal: Trend; kJ: Trend; protein: Trend; loggedDays: number; enough: boolean };

/** One read of the range, turned into the trend of each measure. */
async function loadTrends(
  reads: Pick<FoodSeriesReads, 'getDailySeries'>,
  to: CivilDate,
  range: TrendRange,
): Promise<Result<Loaded, SeriesReadError>> {
  const series = await reads.getDailySeries(addDays(to, 1 - range), to);
  if (!series.ok) return series;
  const once = { getDailySeries: async () => series };
  const trend = (measure: TrendMeasure, places: number) =>
    readFoodTrend({ to, range, measure, goals: [], places }, once);
  const [kcal, kJ, protein] = await Promise.all([
    trend({ energy: 'kcal' }, 0),
    trend({ energy: 'kJ' }, 0),
    trend({ macro: 'protein' }, 1),
  ]);
  if (!kcal.ok) return kcal;
  if (!kJ.ok) return kJ;
  if (!protein.ok) return protein;
  return ok({
    kcal: kcal.value,
    kJ: kJ.value,
    protein: protein.value,
    loggedDays: series.value.filter((day) => day.totals.lines.length > 0).length,
    enough: enoughFoodData(series.value, to),
  });
}

function TrendCard(props: {
  title: string;
  unit: string;
  points: Points;
  format: (value: Decimal) => string;
}): ReactElement {
  const { title, unit, points, format } = props;
  const first = points[0];
  const last = points[points.length - 1] ?? first;
  const table = tTrends('food.trends.table', { title, unit });
  const totals = points.map((p) => p.value).sort((a, b) => Number(a) - Number(b));
  return (
    <Card title={title}>
      <Sparkline
        points={points.map((p) => ({ date: p.date, value: Number(p.value), average: Number(p.average) }))}
        label={tTrends('food.trends.chart', {
          title,
          unit,
          first: format(first.value),
          firstDay: formatCivilDate(first.date, 'dayMonth'),
          last: format(last.value),
          lastDay: formatCivilDate(last.date, 'dayMonth'),
          average: format(last.average),
        })}
      />
      {/* The drawing has no axis of its own: the ends and the range of the day totals are written under it. */}
      <p className="chart__axes">
        {tTrends('food.trends.values', {
          first: format(first.value),
          firstDay: formatCivilDate(first.date, 'dayMonth'),
          last: format(last.value),
          lastDay: formatCivilDate(last.date, 'dayMonth'),
          min: format(totals[0] ?? first.value),
          max: format(totals[totals.length - 1] ?? first.value),
          unit,
        })}
      </p>
      <p className="chart__axes">{tTrends('food.trends.legend')}</p>
      <StatTile label={tTrends('food.trends.average')} value={format(last.average)} unit={unit} />
      <details className="chart__table">
        <summary>{t('chart.showTable')}</summary>
        <table>
          <caption className="visually-hidden">{table}</caption>
          <thead>
            <tr>
              <th scope="col">{t('charts.x')}</th>
              <th scope="col">{tTrends('food.trends.totalOf', { unit })}</th>
              <th scope="col">{tTrends('food.trends.averageOf', { unit })}</th>
            </tr>
          </thead>
          <tbody>
            {points.map((p) => (
              <tr key={p.date}>
                <th scope="row">{formatCivilDate(p.date, 'dayMonth')}</th>
                <td>{format(p.value)}</td>
                <td>{format(p.average)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </Card>
  );
}

function Trends({ loaded, range }: { loaded: Loaded; range: TrendRange }): ReactElement {
  if (loaded.loggedDays === 0) return <EmptyState text={t('charts.food.empty')} />;
  const total = String(range);
  // Both units in one range: each section names its own.
  const bothUnits = loaded.kcal.kind === 'trend' && loaded.kJ.kind === 'trend';
  return (
    <>
      {loaded.enough ? (
        <>
          {(['kcal', 'kJ'] as const).map((unit) => {
            const trend = loaded[unit];
            return trend.kind === 'trend' ? (
              <TrendCard
                key={unit}
                title={
                  bothUnits
                    ? tTrends('food.trends.energyIn', { unit: t(`food.unit.${unit}`) })
                    : tTrends('food.trends.energy')
                }
                unit={t(`food.unit.${unit}`)}
                points={trend.points}
                format={formatEnergy}
              />
            ) : null;
          })}
          {loaded.protein.kind === 'trend' ? (
            <TrendCard
              title={tTrends('food.trends.protein')}
              unit={t('food.measure.g')}
              points={loaded.protein.points}
              format={formatAmount}
            />
          ) : null}
        </>
      ) : (
        <p>{t('charts.food.notEnough')}</p>
      )}
      <Card title={tTrends('food.trends.logged')}>
        <div className="food__row">
          <ProgressRing fraction={loaded.loggedDays / range} tone="exercise" />
          <div>
            <p>{pluralText(tTrends('food.trends.loggedOf', { n: String(loaded.loggedDays), total }), range)}</p>
            <p>{tTrends('food.trends.loggedNote')}</p>
          </div>
        </div>
      </Card>
    </>
  );
}

export interface TrendsScreenProps {
  /** The civil date of today (D-306), the last day of every range. */
  today: CivilDate;
  reads: Pick<FoodSeriesReads, 'getDailySeries'>;
  /** The range named by the URL, as History keeps it; absent, the screen holds its own. */
  range?: string | null;
  onRange?: (days: TrendRange) => void;
}

export function TrendsScreen({ today, reads, range: named, onRange }: TrendsScreenProps): ReactElement {
  useDocumentTitle(tTrends('food.trends.title'));
  const [ownRange, setOwnRange] = useState<TrendRange>(90);
  const range = TREND_RANGES.find((days) => String(days) === named) ?? ownRange;
  const setRange = (days: TrendRange) => {
    setOwnRange(days);
    onRange?.(days);
  };
  const [attempt, setAttempt] = useState(0);
  // The answer is kept with the question it answers, so a new range or a retry shows "loading" until its own arrives.
  const asked = `${range}-${attempt}`;
  const [answer, setAnswer] = useState<{ asked: string; result: Result<Loaded, SeriesReadError> } | null>(null);
  const result = answer?.asked === asked ? answer.result : null;

  useEffect(() => {
    let live = true;
    void loadTrends(reads, today, range).then((found) => live && setAnswer({ asked, result: found }));
    return () => {
      live = false;
    };
  }, [reads, today, range, asked]);

  return (
    <section className="screen food" id="food-trends">
      <h1 tabIndex={-1} className="screen__title">
        {tTrends('food.trends.title')}
      </h1>
      <p>{tTrends('food.trends.intro')}</p>
      <div role="group" aria-label={t('charts.range')} className="history__range">
        {TREND_RANGES.map((days) => (
          <Chip key={days} text={rangeText(days)} selected={days === range} onPress={() => setRange(days)} />
        ))}
      </div>
      <p aria-live="polite">
        {t('charts.period', {
          from: formatCivilDate(addDays(today, 1 - range), 'short'),
          to: formatCivilDate(today, 'short'),
        })}
      </p>
      {result === null ? <LoadingState rows={3} /> : null}
      {result?.ok ? <Trends loaded={result.value} range={range} /> : null}
      {result && !result.ok ? (
        <div>
          <p role="alert">
            {result.error.kind === 'invalid'
              ? tTrends('food.trends.loadFailed')
              : readFailureText(result.error, undefined, { hasPeriod: true })}
          </p>
          <Button variant="secondary" onPress={() => setAttempt((n) => n + 1)}>
            {t('action.retry')}
          </Button>
        </div>
      ) : null}
    </section>
  );
}

/** The entry on the food day (SCR-011). */
export function TrendsLink({ href }: { href: string }): ReactElement {
  return (
    <a className="link link--standalone" href={href}>
      {tTrends('food.trends.link')}
    </a>
  );
}
