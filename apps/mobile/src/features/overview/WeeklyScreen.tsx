// The native weekly summary (SCR-063, F-017 and F-018; web: apps/web/src/app/routes/WeeklySummary.tsx): the athlete's own
// week, Monday to Sunday (D-334), from the food and strength week views. Owner-only: both views filter on the caller; the
// app has no per-feature switch. Saving the week as a picture is not built: it needs a drawing package the app lacks.
import { LOCALE, formatCivilDate, pluralText, t } from '@reps/i18n';
import { foodWeekReads, formatDayTotals } from '@reps/domain-food';
import { strengthWeekReads, weekStartOfDate } from '@reps/domain-strength';
import { addDays, type CivilDate } from '@reps/shared/time';
import { AppText, Button, Screen, useTheme } from '@reps/ui-native';
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { useJournalContext } from '../journal-context.ts';
import { readFailureText } from '../read-failure.ts';
import { strengthRoutes } from '../routes.ts';
import { useLoad } from '../useLoad.ts';

const count = (n: number): string => new Intl.NumberFormat(LOCALE).format(n);

function Part({ heading, children }: { heading: string; children: ReactNode }) {
  const theme = useTheme();
  return (
    <View style={{ gap: theme.spacing.space2 }}>
      <AppText accessibilityRole="header">{heading}</AppText>
      {children}
    </View>
  );
}

const loading = () => <AppText color="muted">{t('state.loading')}</AppText>;
const failed = (error: { kind: string }) => (
  <AppText accessibilityRole="alert">{readFailureText(error, t('weekly.loadFailed'))}</AppText>
);

export function WeeklyScreen() {
  const { accountId, today } = useJournalContext();
  const thisWeek = weekStartOfDate(today);
  const [weekStart, setWeekStart] = useState<CivilDate>(thisWeek);
  const key = accountId === null ? null : `${accountId}|week|${weekStart}`;
  const options = { key, onUnauthenticated: strengthRoutes.signIn };
  const [food] = useLoad(() => foodWeekReads.getWeekTotals(weekStart), options);
  const [strength] = useLoad(() => strengthWeekReads.getWeekSummary(weekStart), options);
  if (accountId === null) return null;

  const lines =
    food.status === 'ready' ? formatDayTotals({ journalDate: food.value.weekStart, lines: food.value.lines }) : [];
  const week = strength.status === 'ready' ? strength.value : null;
  const noData =
    food.status === 'ready' &&
    strength.status === 'ready' &&
    lines.length === 0 &&
    (week === null || week.sessionCount === 0);
  const atThisWeek = weekStart >= thisWeek;
  return (
    <Screen scroll>
      <AppText variant="title" accessibilityRole="header">
        {t('weekly.title')}
      </AppText>
      <AppText>{t('weekly.intro')}</AppText>
      <Button variant="secondary" label={t('weekly.previous')} onPress={() => setWeekStart(addDays(weekStart, -7))} />
      <Button
        variant="secondary"
        label={t('weekly.next')}
        disabled={atThisWeek}
        onPress={() => setWeekStart(addDays(weekStart, 7))}
      />
      {atThisWeek ? (
        <AppText variant="caption" color="muted">
          {t('weekly.thisWeek')}
        </AppText>
      ) : null}
      <AppText accessibilityLiveRegion="polite">
        {t('weekly.range', {
          from: formatCivilDate(weekStart, 'dayMonth'),
          to: formatCivilDate(addDays(weekStart, 6), 'short'),
        })}
      </AppText>
      {noData ? (
        <AppText color="muted">{t('weekly.empty')}</AppText>
      ) : (
        <>
          <Part heading={t('weekly.food.heading')}>
            {food.status === 'loading' ? loading() : null}
            {food.status === 'error' ? failed(food.error) : null}
            {food.status === 'ready' && lines.length === 0 ? (
              <AppText color="muted">{t('weekly.food.empty')}</AppText>
            ) : null}
            {lines.map((line) => (
              <AppText key={line.unit}>
                {t('weekly.food.line', {
                  total: t('weekly.food.total', { value: line.displayTotal, unit: t(`food.unit.${line.unit}`) }),
                  entries: pluralText(t('weekly.food.entries', { count: count(line.entryCount) }), line.entryCount),
                })}
              </AppText>
            ))}
          </Part>
          <Part heading={t('weekly.strength.heading')}>
            {strength.status === 'loading' ? loading() : null}
            {strength.status === 'error' ? failed(strength.error) : null}
            {strength.status === 'ready' && (week === null || week.sessionCount === 0) ? (
              <AppText color="muted">{t('weekly.strength.empty')}</AppText>
            ) : null}
            {week !== null && week.sessionCount > 0 ? (
              <>
                <AppText>
                  {pluralText(t('weekly.strength.sessions', { count: count(week.sessionCount) }), week.sessionCount)}
                </AppText>
                <AppText>
                  {pluralText(t('weekly.strength.sets', { count: count(week.setCount) }), week.setCount)}
                </AppText>
                <AppText>
                  {pluralText(t('weekly.strength.reps', { count: count(week.repCount) }), week.repCount)}
                </AppText>
              </>
            ) : null}
          </Part>
        </>
      )}
      <Button variant="secondary" label={t('action.back')} onPress={strengthRoutes.back} />
    </Screen>
  );
}
