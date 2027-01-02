// The single days of the shown week on SCR-063 (web: apps/web/src/app/routes/week-days.tsx): the daily totals and set
// counts as the database returned them. The device recomputes no total; a day with nothing has no row.
import { weekDayName, weekSessionStats, weekSessionTitle } from '@reps/app-core/strength';
import { formatDayTotals, type FoodSeriesReads } from '@reps/domain-food';
import { strengthData, type StrengthSeriesReads } from '@reps/domain-strength';
import { LOCALE, pluralText, t } from '@reps/i18n';
import { addDays, type CivilDate } from '@reps/shared/time';
import { AppText, Icon, useTheme } from '@reps/ui-native';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { readFailureText } from '../read-failure.ts';
import { RetryBlock } from '../RetryBlock.tsx';
import { strengthRoutes } from '../routes.ts';
import { useLoad } from '../useLoad.ts';

const number = (n: number): string => new Intl.NumberFormat(LOCALE).format(n);

type Props<R> = { reads: R; weekStart: CivilDate; accountId: string };

function Rows({ rows }: { rows: ReadonlyArray<{ date: CivilDate; text: string }> }) {
  const theme = useTheme();
  return rows.map(({ date, text }) => (
    <View
      key={date}
      accessible
      style={{
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'space-between',
        gap: theme.spacing.space2,
        paddingVertical: theme.spacing.space2,
        borderTopWidth: 1,
        borderTopColor: theme.colors.cardBorder,
      }}
    >
      <AppText>{weekDayName(date)}</AppText>
      <AppText color="muted">{text}</AppText>
    </View>
  ));
}

const failed = (error: unknown, onRetry: () => void) => (
  <RetryBlock text={readFailureText(error as { kind: string }, t('weekly.loadFailed'))} onRetry={onRetry} />
);

export function FoodDays({ reads, weekStart, accountId }: Props<FoodSeriesReads>) {
  const [load, reload] = useLoad(() => reads.getDailySeries(weekStart, addDays(weekStart, 6)), {
    key: `${accountId}|week-food-days|${weekStart}`,
    onUnauthenticated: strengthRoutes.signIn,
  });
  if (load.status === 'loading') return null;
  if (load.status === 'error') return failed(load.error, reload);
  return (
    <Rows
      rows={load.value.map((day) => ({
        date: day.totals.journalDate,
        text: formatDayTotals(day.totals)
          .map((line) =>
            t('weekly.food.line', {
              total: `${line.displayTotal} ${t(`food.unit.${line.unit}`)}`,
              entries: pluralText(t('weekly.food.entries', { count: number(line.entryCount) }), line.entryCount),
            }),
          )
          .join(' · '),
      }))}
    />
  );
}

export function StrengthDays({ reads, weekStart, accountId }: Props<StrengthSeriesReads>) {
  const [load, reload] = useLoad(() => reads.getDailySeries(weekStart, addDays(weekStart, 6)), {
    key: `${accountId}|week-strength-days|${weekStart}`,
    onUnauthenticated: strengthRoutes.signIn,
  });
  if (load.status === 'loading') return null;
  if (load.status === 'error') return failed(load.error, reload);
  return (
    <Rows
      rows={load.value.map((day) => ({
        date: day.sessionDate,
        text: pluralText(t('weekly.strength.sets', { count: number(day.setCount) }), day.setCount),
      }))}
    />
  );
}

/** The week's sessions by name, sets, repetitions and minutes; the daily set counts while there is none to list. */
export function StrengthSessions({
  weekStart,
  accountId,
  fallback,
}: Omit<Props<unknown>, 'reads'> & { fallback: ReactNode }) {
  const theme = useTheme();
  const [load] = useLoad(() => strengthData.listSessions(weekStart, addDays(weekStart, 6)), {
    key: `${accountId}|week-sessions|${weekStart}`,
    onUnauthenticated: strengthRoutes.signIn,
  });
  if (load.status !== 'ready' || load.value.length === 0) return fallback;
  return [...load.value]
    .sort((a, b) => a.sessionDate.localeCompare(b.sessionDate))
    .map((s) => (
      <View
        key={s.id}
        accessible
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: theme.spacing.space2,
          paddingVertical: theme.spacing.space2,
          borderTopWidth: 1,
          borderTopColor: theme.colors.cardBorder,
        }}
      >
        <View style={{ flex: 1, gap: theme.spacing.space1 }}>
          <AppText weight="700">{weekSessionTitle(s.sessionDate, s.routineName)}</AppText>
          <AppText variant="caption" color="muted">
            {weekSessionStats(s)}
          </AppText>
        </View>
        <Icon name="check" color={theme.colors.focus} />
      </View>
    ));
}
