// SCR-098 long-term trends (web: food/ui/TrendsScreen.tsx; F-125): the energy and the protein of the last 7, 30, 90 days
// or one year with their moving average, a sparkline and the same numbers as a list. The totals come from the database;
// kcal and kJ stay apart (D-302). Fewer than 5 of the last 7 days logged reads "not enough data". Owner-only.
import { formatCivilDate, formatPercent, pluralText, t } from '@reps/i18n';
import { tTrends } from '@reps/i18n/trends';
import { trendRangeText } from '@reps/app-core/food-trends';
import {
  foodSeriesReads,
  formatAmount,
  formatEnergy,
  readTrendSummary,
  TREND_RANGES,
  type TrendRange,
  type TrendSummary,
  type TrendSummaryPoints,
} from '@reps/domain-food';
import type { Decimal } from '@reps/shared/decimal';
import { addDays, type CivilDate } from '@reps/shared/time';
import {
  AppText,
  BackControl,
  Card,
  Chip,
  Icon,
  List,
  ListRow,
  ProgressRing,
  Screen,
  StatTile,
  TextButton,
  useTheme,
} from '@reps/ui-native';
import { useState } from 'react';
import { View } from 'react-native';
import { useJournalContext } from '../journal-context.ts';
import { readFailureText } from '../read-failure.ts';
import { RetryBlock } from '../RetryBlock.tsx';
import { foodRoutes, strengthRoutes } from '../routes.ts';
import { LoadingLine, Row } from '../ui.tsx';
import { useLoad } from '../useLoad.ts';
import { Sparkline } from './Sparkline.tsx';

/** Table rows mounted at first and per "show more", the newest days kept. */
const TABLE_PAGE = 30;

function TrendCard(props: {
  title: string;
  unit: string;
  points: TrendSummaryPoints;
  format: (value: Decimal) => string;
  icon: 'flame' | 'utensils';
  tone: 'brand' | 'fresh';
}) {
  const { title, unit, points, format, icon, tone } = props;
  const theme = useTheme();
  const [table, setTable] = useState(false);
  const [rows, setRows] = useState(TABLE_PAGE);
  const first = points[0];
  const last = points[points.length - 1] ?? first;
  const totals = points.map((p) => p.value).sort((a, b) => Number(a) - Number(b));
  return (
    <Card title={title} action={<Icon name={icon} color={theme.colors.focus} size={24} />}>
      <Sparkline
        tone={tone}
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
      <AppText variant="caption" color="muted">
        {tTrends('food.trends.values', {
          first: format(first.value),
          firstDay: formatCivilDate(first.date, 'dayMonth'),
          last: format(last.value),
          lastDay: formatCivilDate(last.date, 'dayMonth'),
          min: format(totals[0] ?? first.value),
          max: format(totals[totals.length - 1] ?? first.value),
          unit,
        })}
      </AppText>
      <AppText variant="caption" color="muted">
        {tTrends('food.trends.legend')}
      </AppText>
      <StatTile label={tTrends('food.trends.average')} value={format(last.average)} unit={unit} />
      <TextButton
        label={t('chart.showTable')}
        accessibilityLabel={[t('chart.showTable'), title].join(': ')}
        expanded={table}
        onPress={() => setTable((shown) => !shown)}
      />
      {table ? (
        <>
          <AppText accessibilityRole="header">{tTrends('food.trends.table', { title, unit })}</AppText>
          {points.length > rows ? (
            <TextButton
              label={t('workouts.loadMore')}
              accessibilityLabel={[t('workouts.loadMore'), title].join(': ')}
              onPress={() => setRows((count) => count + TABLE_PAGE)}
            />
          ) : null}
          <List plain>
            {points.slice(-rows).map((p) => (
              <ListRow
                key={p.date}
                title={formatCivilDate(p.date, 'dayMonth')}
                subtitle={[
                  [tTrends('food.trends.totalOf', { unit }), format(p.value)].join(': '),
                  [tTrends('food.trends.averageOf', { unit }), format(p.average)].join(': '),
                ].join(' · ')}
              />
            ))}
          </List>
        </>
      ) : null}
    </Card>
  );
}

function Trends({ loaded, range }: { loaded: TrendSummary; range: TrendRange }) {
  const theme = useTheme();
  if (loaded.loggedDays === 0) return <AppText color="muted">{t('charts.food.empty')}</AppText>;
  // Both units in one range: each section names its own.
  const bothUnits = loaded.kcal.kind === 'trend' && loaded.kJ.kind === 'trend';
  return (
    <>
      <Card title={tTrends('food.trends.logged')}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.space4 }}>
          <View style={{ flex: 1, gap: theme.spacing.space2 }}>
            <AppText color="focus" weight="700" size={18}>
              {pluralText(
                tTrends('food.trends.loggedOf', { n: String(loaded.loggedDays), total: String(range) }),
                range,
              )}
            </AppText>
            <AppText variant="caption" color="muted">
              {tTrends('food.trends.loggedNote')}
            </AppText>
          </View>
          <View style={{ alignItems: 'center', justifyContent: 'center' }}>
            <ProgressRing fraction={loaded.loggedDays / range} tone="brand" />
            <View
              style={{ position: 'absolute' }}
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
            >
              <AppText weight="700">{formatPercent(Math.round((loaded.loggedDays / range) * 100))}</AppText>
            </View>
          </View>
        </View>
      </Card>
      {loaded.enough ? (
        <>
          {(['kcal', 'kJ'] as const).map((unit) => {
            const trend = loaded[unit];
            return trend.kind === 'trend' ? (
              <TrendCard
                key={[unit, range].join(':')}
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
              key={['protein', range].join(':')}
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
        <AppText>{t('charts.food.notEnough')}</AppText>
      )}
    </>
  );
}

export function TrendsScreen() {
  const { accountId, today } = useJournalContext();
  if (accountId === null) return null;
  return <TrendsFor key={accountId} accountId={accountId} today={today} />;
}

function TrendsFor({ accountId, today }: { accountId: string; today: CivilDate }) {
  const theme = useTheme();
  const [range, setRange] = useState<TrendRange>(90);
  const [load, reload] = useLoad(() => readTrendSummary(foodSeriesReads, today, range), {
    key: `${accountId}:${today}:${range}`,
    onUnauthenticated: strengthRoutes.signIn,
  });
  return (
    <Screen scroll>
      <BackControl label={t('action.back')} onPress={foodRoutes.back} />
      <AppText variant="title" accessibilityRole="header">
        {tTrends('food.trends.title')}
      </AppText>
      <AppText>{tTrends('food.trends.intro')}</AppText>
      <View
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          alignItems: 'baseline',
          justifyContent: 'space-between',
          gap: theme.spacing.space2,
        }}
      >
        <AppText weight="700">{t('charts.range')}</AppText>
        <AppText variant="caption" color="muted" accessibilityLiveRegion="polite">
          {t('charts.period', {
            from: formatCivilDate(addDays(today, 1 - range), 'short'),
            to: formatCivilDate(today, 'short'),
          })}
        </AppText>
      </View>
      <Row>
        {TREND_RANGES.map((days) => (
          <Chip key={days} text={trendRangeText(days)} selected={days === range} onPress={() => setRange(days)} />
        ))}
      </Row>
      {load.status === 'loading' ? <LoadingLine /> : null}
      {load.status === 'ready' ? <Trends loaded={load.value} range={range} /> : null}
      {load.status === 'error' ? (
        <RetryBlock
          text={
            load.error.kind === 'invalid'
              ? tTrends('food.trends.loadFailed')
              : readFailureText(load.error, undefined, { hasPeriod: true })
          }
          onRetry={reload}
        />
      ) : null}
    </Screen>
  );
}
