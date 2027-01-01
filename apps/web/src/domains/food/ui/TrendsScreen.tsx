// SCR-098 Insights and long-term trend analysis (Task 133, F-125; drawing UI-174): the energy and the protein of the last
// 7, 30 or 90 days (owner answer to Question 111) or one year (audit N57, the drawing's "1 an") with the moving average of the
// trend model (Task 132), a sparkline and a table of the same numbers. The totals come from the database and are never
// recomputed; kcal and kJ stay apart (D-302). Fewer than 5 of the last 7 days logged reads "not enough data".
// Not shown, because no rule or read defines them: the drawing's change against the previous period and its weekly
// protein averages (the protein follows the same daily moving average). Owner-only, no trainer view.
import { useEffect, useState, type ReactElement } from 'react';
import { formatCivilDate, formatPercent, pluralText, t } from '@reps/i18n';
import { tTrends } from '@reps/i18n/trends';
import { trendRangeText } from '@reps/app-core/food-trends';
import {
  TREND_RANGES,
  type FoodSeriesReads,
  readTrendSummary,
  type SeriesReadError,
  type TrendRange,
  type TrendSummary,
  type TrendSummaryPoints,
} from '@reps/domain-food';
import { formatAmount, formatEnergy } from '@reps/domain-food/model';
import type { Decimal } from '@reps/shared/decimal';
import type { Result } from '@reps/shared/result';
import { addDays, type CivilDate } from '@reps/shared/time';
import {
  Card,
  Chip,
  EmptyState,
  Icon,
  LoadingState,
  ProgressRing,
  readFailureText,
  StatTile,
  useDocumentTitle,
  ReadError,
} from '../../../ui-kit/index.ts';
import { Sparkline } from './Sparkline.tsx';
import './food.css';

function TrendCard(props: {
  title: string;
  unit: string;
  points: TrendSummaryPoints;
  format: (value: Decimal) => string;
  icon: 'flame' | 'utensils';
  tone: 'brand' | 'fresh';
}): ReactElement {
  const { title, unit, points, format, icon, tone } = props;
  // The rows (up to a year of them) are drawn only while the table is shown.
  const [tableOpen, setTableOpen] = useState(false);
  const first = points[0];
  const last = points[points.length - 1] ?? first;
  const table = tTrends('food.trends.table', { title, unit });
  // The drawing is scaled to the totals and their average together.
  const totals = points.flatMap((p) => [p.value, p.average]).sort((a, b) => Number(a) - Number(b));
  return (
    <Card
      title={title}
      action={
        <span className={['b7-icon', `b7-icon--${tone}`].join(' ')}>
          <Icon name={icon} size={24} />
        </span>
      }
    >
      <Sparkline
        tone={tone}
        axis={{
          min: `${format(totals[0] ?? first.value)} ${unit}`,
          max: `${format(totals[totals.length - 1] ?? first.value)} ${unit}`,
        }}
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
      <div className="b7-average">
        <StatTile label={tTrends('food.trends.average')} value={format(last.average)} unit={unit} />
      </div>
      <details className="chart__table b7-details" onToggle={(event) => setTableOpen(event.currentTarget.open)}>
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
            {(tableOpen ? points : []).map((p) => (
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

function Trends({ loaded, range }: { loaded: TrendSummary; range: TrendRange }): ReactElement {
  if (loaded.loggedDays === 0) return <EmptyState text={t('charts.food.empty')} />;
  const total = String(range);
  // Both units in one range: each section names its own.
  const bothUnits = loaded.kcal.kind === 'trend' && loaded.kJ.kind === 'trend';
  return (
    <>
      <Card title={tTrends('food.trends.logged')}>
        <div className="b7-logged">
          <div>
            <p className="b7-count">
              {pluralText(tTrends('food.trends.loggedOf', { n: String(loaded.loggedDays), total }), range)}
            </p>
            <p className="b7-note">{tTrends('food.trends.loggedNote')}</p>
          </div>
          <div className="b7-ring">
            <ProgressRing fraction={loaded.loggedDays / range} tone="exercise" size={96} />
            <span aria-hidden="true">{formatPercent(Math.round((loaded.loggedDays / range) * 100))}</span>
          </div>
        </div>
      </Card>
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
                icon="flame"
                tone="brand"
              />
            ) : null;
          })}
          {loaded.protein.kind === 'trend' ? (
            <TrendCard
              title={tTrends('food.trends.protein')}
              unit={t('food.measure.g')}
              points={loaded.protein.points}
              format={formatAmount}
              icon="utensils"
              tone="fresh"
            />
          ) : null}
        </>
      ) : (
        <p>{t('charts.food.notEnough')}</p>
      )}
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
  const [answer, setAnswer] = useState<{ asked: string; result: Result<TrendSummary, SeriesReadError> } | null>(null);
  const result = answer?.asked === asked ? answer.result : null;

  useEffect(() => {
    let live = true;
    void readTrendSummary(reads, today, range).then((found) => live && setAnswer({ asked, result: found }));
    return () => {
      live = false;
    };
  }, [reads, today, range, asked]);

  return (
    <section className="screen food" id="food-trends">
      <div className="screen-header__text">
        <h1 tabIndex={-1} className="screen__title">
          {tTrends('food.trends.title')}
        </h1>
        <p className="b7-note">{tTrends('food.trends.intro')}</p>
      </div>
      <div className="b7-period">
        <span aria-hidden="true">{t('charts.range')}</span>
        <p aria-live="polite">
          {t('charts.period', {
            from: formatCivilDate(addDays(today, 1 - range), 'short'),
            to: formatCivilDate(today, 'short'),
          })}
        </p>
      </div>
      <div role="group" aria-label={t('charts.range')} className="history__range">
        {TREND_RANGES.map((days) => (
          <Chip key={days} text={trendRangeText(days)} selected={days === range} onPress={() => setRange(days)} />
        ))}
      </div>
      {result === null ? <LoadingState rows={3} /> : null}
      {result?.ok ? <Trends loaded={result.value} range={range} /> : null}
      {result && !result.ok ? (
        <ReadError
          text={
            result.error.kind === 'invalid'
              ? tTrends('food.trends.loadFailed')
              : readFailureText(result.error, undefined, { hasPeriod: true })
          }
          onRetry={() => setAttempt((n) => n + 1)}
        />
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
