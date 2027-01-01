// The native history (SCR-065, F-017 and F-018; web: apps/web/src/app/routes/History.tsx): the athlete's own food and
// workout history over 7, 30 or 90 days. The device recomputes no total. Each series is a drawn line (LineChart.tsx)
// with the values of the web chart's text table under it. Owner-only.
import { formatCivilDate, formatDecimal, t, type MessageKey } from '@reps/i18n';
import { enoughFoodData, foodSeriesReads, HISTORY_RANGES, type HistoryRange, type SeriesDay } from '@reps/domain-food';
import { strengthSeriesReads, type StrengthDay } from '@reps/domain-strength';
import type { Decimal } from '@reps/shared/decimal';
import { addDays, type CivilDate } from '@reps/shared/time';
import { AppText, BackControl, Card, ChoiceGroup, Screen, useTheme, HeroImage } from '@reps/ui-native';
import { useState } from 'react';
import { View } from 'react-native';
import { useJournalContext } from '../journal-context.ts';
import { readFailureText } from '../read-failure.ts';
import { RetryBlock } from '../RetryBlock.tsx';
import { strengthRoutes } from '../routes.ts';
import { useLoad, type Load } from '../useLoad.ts';
import { LineChart, type ChartPoint } from './LineChart.tsx';
import { LoadingLine } from '../ui.tsx';

const RANGE_KEY = {
  7: 'charts.range.7',
  30: 'charts.range.30',
  90: 'charts.range.90',
} as const satisfies Record<HistoryRange, MessageKey>;

type Point = ChartPoint & { text: string };

/** One series: its title, axes, drawn line and values; also the dashboard's week widget. */
export function Series({
  title,
  xLabel = t('charts.x'),
  yLabel,
  points,
  range,
  table,
}: {
  title: string;
  xLabel?: string;
  yLabel: string;
  points: ReadonlyArray<Point>;
  range?: { from: CivilDate; to: CivilDate };
  /** The history's card: a pill beside the title and a header row over the values. */
  table?: { pill: string; tone: 'brand' | 'fresh'; column: string };
}) {
  const theme = useTheme();
  return (
    <View style={{ gap: theme.spacing.space1 }}>
      {table ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.space2 }}>
          <View style={{ flex: 1 }}>
            <AppText weight="700">{title}</AppText>
          </View>
          <View
            style={{
              paddingHorizontal: theme.spacing.space2 + theme.spacing.space1,
              paddingVertical: theme.spacing.space1,
              borderRadius: theme.radius.pill,
              backgroundColor: `${theme.colors[table.tone]}24`,
            }}
          >
            <AppText variant="caption" weight="600">
              {table.pill}
            </AppText>
          </View>
        </View>
      ) : (
        <AppText>{title}</AppText>
      )}
      <AppText variant="caption" color="muted">
        {t('chart.axes', { y: yLabel, x: xLabel })}
      </AppText>
      <LineChart points={points} {...(range ? { range } : {})} />
      {table ? (
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: theme.spacing.space2 }}>
          <AppText variant="caption" color="muted" weight="600">
            {xLabel}
          </AppText>
          <AppText variant="caption" color="muted" weight="600">
            {table.column}
          </AppText>
        </View>
      ) : null}
      {points.map((p, i) => (
        <View
          key={i}
          accessible
          style={{
            flexDirection: 'row',
            justifyContent: 'space-between',
            paddingVertical: theme.spacing.space2,
            borderTopWidth: 1,
            borderTopColor: theme.colors.cardBorder,
          }}
        >
          <AppText>{p.label}</AppText>
          <AppText>{p.text}</AppText>
        </View>
      ))}
    </View>
  );
}

const loading = () => <LoadingLine />;
const failed = (error: unknown, onRetry: () => void) => {
  const read = error as { kind: string };
  return <RetryBlock text={readFailureText(read, t('charts.loadFailed'), { hasPeriod: true })} onRetry={onRetry} />;
};

function FoodPart({
  state,
  from,
  to,
  onRetry,
}: {
  state: Load<SeriesDay[], unknown>;
  from: CivilDate;
  to: CivilDate;
  onRetry: () => void;
}) {
  if (state.status === 'loading') return loading();
  if (state.status === 'error') return failed(state.error, onRetry);
  const days = state.value;
  const units = (['kcal', 'kJ'] as const).filter((unit) =>
    days.some((d) => d.totals.lines.some((l) => l.unit === unit)),
  );
  if (units.length === 0) return <AppText color="muted">{t('charts.food.empty')}</AppText>;
  if (!enoughFoodData(days, to)) return <AppText>{t('charts.food.notEnough')}</AppText>;
  return units.map((unit) => (
    <Series
      key={unit}
      title={t('charts.food.title')}
      yLabel={t('charts.food.y', { unit: t(`food.unit.${unit}`) })}
      range={{ from, to }}
      table={{
        pill: t(`food.unit.${unit}`),
        tone: 'brand',
        column: t('charts.food.y', { unit: t(`food.unit.${unit}`) }),
      }}
      points={days.flatMap((d) => {
        const line = d.totals.lines.find((l) => l.unit === unit);
        return line
          ? [
              {
                label: formatCivilDate(d.totals.journalDate, 'dayMonth'),
                date: d.totals.journalDate,
                value: Number(line.totalUnrounded),
                text: formatDecimal(line.totalUnrounded, 0),
              },
            ]
          : [];
      })}
    />
  ));
}

function StrengthPart({
  state,
  from,
  to,
  onRetry,
}: {
  state: Load<StrengthDay[], unknown>;
  from: CivilDate;
  to: CivilDate;
  onRetry: () => void;
}) {
  if (state.status === 'loading') return loading();
  if (state.status === 'error') return failed(state.error, onRetry);
  if (state.value.length === 0) return <AppText color="muted">{t('charts.strength.empty')}</AppText>;
  return (
    <Series
      title={t('charts.strength.title')}
      yLabel={t('charts.strength.y')}
      range={{ from, to }}
      table={{
        pill: t('charts.total', { count: String(state.value.reduce((sum, d) => sum + d.setCount, 0)) }),
        tone: 'fresh',
        column: t('charts.strength.y'),
      }}
      points={state.value.map((d) => ({
        label: formatCivilDate(d.sessionDate, 'dayMonth'),
        date: d.sessionDate,
        value: d.setCount,
        text: formatDecimal(String(d.setCount) as Decimal, 0),
      }))}
    />
  );
}

export function HistoryScreen() {
  const { accountId, today } = useJournalContext();
  const [range, setRange] = useState<HistoryRange>(7);
  const from = addDays(today, -(range - 1));
  const key = accountId === null ? null : `${accountId}|history-series|${from}|${today}`;
  const options = { key, onUnauthenticated: strengthRoutes.signIn };
  const [food, reloadFood] = useLoad(() => foodSeriesReads.getDailySeries(from, today), options);
  const [strength, reloadStrength] = useLoad(() => strengthSeriesReads.getDailySeries(from, today), options);
  if (accountId === null) return null;
  return (
    <Screen scroll>
      <BackControl label={t('action.back')} onPress={strengthRoutes.back} />
      <Card>
        <HeroImage art="istoric" variant="banner" />
        <AppText variant="title" accessibilityRole="header">
          {t('charts.title')}
        </AppText>
        <AppText>{t('charts.intro')}</AppText>
      </Card>
      <ChoiceGroup
        layout="chips"
        legend={t('charts.range')}
        value={String(range)}
        options={HISTORY_RANGES.map((days) => ({ value: String(days), label: t(RANGE_KEY[days]) }))}
        onChange={(value) => setRange(HISTORY_RANGES.find((days) => String(days) === value) ?? range)}
      />
      <AppText variant="caption" color="muted" accessibilityLiveRegion="polite">
        {t('charts.period', { from: formatCivilDate(from, 'short'), to: formatCivilDate(today, 'short') })}
      </AppText>
      <AppText size={18} weight="700" accessibilityRole="header">
        {t('charts.food.heading')}
      </AppText>
      <Card>
        <FoodPart state={food} from={from} to={today} onRetry={reloadFood} />
      </Card>
      <AppText size={18} weight="700" accessibilityRole="header">
        {t('charts.strength.heading')}
      </AppText>
      <Card>
        <StrengthPart state={strength} from={from} to={today} onRetry={reloadStrength} />
      </Card>
    </Screen>
  );
}
