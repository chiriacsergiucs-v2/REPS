// The native history (SCR-065, F-017 and F-018; web: apps/web/src/app/routes/History.tsx): the athlete's own food and
// workout history over 7, 30 or 90 days. The device recomputes no total. Each series is shown as the values of the web
// chart's text table: a drawn graph needs a vector-drawing package the app does not have. Owner-only.
import { formatCivilDate, formatDecimal, t, type MessageKey } from '@reps/i18n';
import { enoughFoodData, foodSeriesReads, HISTORY_RANGES, type HistoryRange, type SeriesDay } from '@reps/domain-food';
import { strengthSeriesReads, type StrengthDay } from '@reps/domain-strength';
import type { Decimal } from '@reps/shared/decimal';
import { addDays, type CivilDate } from '@reps/shared/time';
import { AppText, Button, ChoiceGroup, Screen, useTheme } from '@reps/ui-native';
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { useJournalContext } from '../journal-context.ts';
import { strengthRoutes } from '../routes.ts';
import { useLoad, type Load } from '../useLoad.ts';

const RANGE_KEY = {
  7: 'charts.range.7',
  30: 'charts.range.30',
  90: 'charts.range.90',
} as const satisfies Record<HistoryRange, MessageKey>;

type Point = { label: string; value: string };

function Part({ heading, children }: { heading: string; children: ReactNode }) {
  const theme = useTheme();
  return (
    <View style={{ gap: theme.spacing.space2 }}>
      <AppText accessibilityRole="header">{heading}</AppText>
      {children}
    </View>
  );
}

function Series({ title, yLabel, points }: { title: string; yLabel: string; points: ReadonlyArray<Point> }) {
  const theme = useTheme();
  return (
    <View style={{ gap: theme.spacing.space1 }}>
      <AppText>{title}</AppText>
      <AppText variant="caption" color="muted">
        {t('chart.axes', { y: yLabel, x: t('charts.x') })}
      </AppText>
      {points.map((p, i) => (
        <View key={i} accessible style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <AppText>{p.label}</AppText>
          <AppText>{p.value}</AppText>
        </View>
      ))}
    </View>
  );
}

const loading = () => <AppText color="muted">{t('state.loading')}</AppText>;
const failed = () => <AppText accessibilityRole="alert">{t('charts.loadFailed')}</AppText>;

function FoodPart({ state, to }: { state: Load<SeriesDay[], unknown>; to: CivilDate }) {
  if (state.status === 'loading') return loading();
  if (state.status === 'error') return failed();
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
      points={days.flatMap((d) => {
        const line = d.totals.lines.find((l) => l.unit === unit);
        return line
          ? [
              {
                label: formatCivilDate(d.totals.journalDate, 'dayMonth'),
                value: formatDecimal(line.totalUnrounded, 0),
              },
            ]
          : [];
      })}
    />
  ));
}

function StrengthPart({ state }: { state: Load<StrengthDay[], unknown> }) {
  if (state.status === 'loading') return loading();
  if (state.status === 'error') return failed();
  if (state.value.length === 0) return <AppText color="muted">{t('charts.strength.empty')}</AppText>;
  return (
    <Series
      title={t('charts.strength.title')}
      yLabel={t('charts.strength.y')}
      points={state.value.map((d) => ({
        label: formatCivilDate(d.sessionDate, 'dayMonth'),
        value: formatDecimal(String(d.setCount) as Decimal, 0),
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
  const [food] = useLoad(() => foodSeriesReads.getDailySeries(from, today), options);
  const [strength] = useLoad(() => strengthSeriesReads.getDailySeries(from, today), options);
  if (accountId === null) return null;
  return (
    <Screen scroll>
      <AppText variant="title" accessibilityRole="header">
        {t('charts.title')}
      </AppText>
      <AppText>{t('charts.intro')}</AppText>
      <ChoiceGroup
        legend={t('charts.range')}
        value={String(range)}
        options={HISTORY_RANGES.map((days) => ({ value: String(days), label: t(RANGE_KEY[days]) }))}
        onChange={(value) => setRange(HISTORY_RANGES.find((days) => String(days) === value) ?? range)}
      />
      <AppText accessibilityLiveRegion="polite">
        {t('charts.period', { from: formatCivilDate(from, 'short'), to: formatCivilDate(today, 'short') })}
      </AppText>
      <Part heading={t('charts.food.heading')}>
        <FoodPart state={food} to={today} />
      </Part>
      <Part heading={t('charts.strength.heading')}>
        <StrengthPart state={strength} />
      </Part>
      <Button variant="secondary" label={t('action.back')} onPress={strengthRoutes.back} />
    </Screen>
  );
}
