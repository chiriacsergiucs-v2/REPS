// The native weekly summary (SCR-063, F-017 and F-018; web: apps/web/src/app/routes/WeeklySummary.tsx): the athlete's own
// week, Monday to Sunday (D-334), from the food and strength week views. Owner-only: both views filter on the caller; the
// app has no per-feature switch. Save as picture captures a card
// with the same lines (not shown on screen) and hands it to the share sheet (platform/picture.ts).
import { LOCALE, formatCivilDate, pluralText, t } from '@reps/i18n';
import { foodSeriesReads, foodWeekReads, formatDayTotals } from '@reps/domain-food';
import { strengthSeriesReads, strengthWeekReads, weekStartOfDate } from '@reps/domain-strength';
import { addDays, type CivilDate } from '@reps/shared/time';
import { AppText, BackControl, Button, Screen, Stepper, useTheme, HeroImage } from '@reps/ui-native';
import { useRef, useState, type ComponentRef } from 'react';
import { View } from 'react-native';
import { sharePicture } from '../../platform/picture.ts';
import { useJournalContext } from '../journal-context.ts';
import { RetryBlock } from '../RetryBlock.tsx';
import { readFailureText } from '../read-failure.ts';
import { strengthRoutes } from '../routes.ts';
import { useLoad } from '../useLoad.ts';
import { Part } from './Part.tsx';
import { FoodDays, StrengthDays, StrengthSessions } from './week-days.tsx';
import { LoadingLine } from '../ui.tsx';

const count = (n: number): string => new Intl.NumberFormat(LOCALE).format(n);

const loading = () => <LoadingLine />;
const failed = (error: unknown, onRetry: () => void) => {
  const read = error as { kind: string };
  return <RetryBlock text={readFailureText(read, t('weekly.loadFailed'))} onRetry={onRetry} />;
};

export function WeeklyScreen() {
  const theme = useTheme();
  const { accountId, today } = useJournalContext();
  const thisWeek = weekStartOfDate(today);
  const [weekStart, setWeekStart] = useState<CivilDate>(thisWeek);
  const key = accountId === null ? null : `${accountId}|week|${weekStart}`;
  const options = { key, onUnauthenticated: strengthRoutes.signIn };
  const [food, reloadFood] = useLoad(() => foodWeekReads.getWeekTotals(weekStart), options);
  const [strength, reloadStrength] = useLoad(() => strengthWeekReads.getWeekSummary(weekStart), options);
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
  const range = t('weekly.range', {
    from: formatCivilDate(weekStart, 'dayMonth'),
    to: formatCivilDate(addDays(weekStart, 6), 'short'),
  });
  const foodLines = lines.map((line) => ({
    key: line.unit,
    text: t('weekly.food.line', {
      total: t('weekly.food.total', { value: line.displayTotal, unit: t(`food.unit.${line.unit}`) }),
      entries: pluralText(t('weekly.food.entries', { count: count(line.entryCount) }), line.entryCount),
    }),
  }));
  const strengthLines =
    week !== null && week.sessionCount > 0
      ? [
          pluralText(t('weekly.strength.sessions', { count: count(week.sessionCount) }), week.sessionCount),
          pluralText(t('weekly.strength.sets', { count: count(week.setCount) }), week.setCount),
          pluralText(t('weekly.strength.reps', { count: count(week.repCount) }), week.repCount),
        ]
      : [];
  return (
    <Screen scroll>
      <BackControl label={t('action.back')} onPress={strengthRoutes.back} />
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: theme.spacing.space4,
        }}
      >
        <View style={{ flex: 1, gap: theme.spacing.space1 }}>
          <AppText variant="title" accessibilityRole="header">
            {t('weekly.title')}
          </AppText>
          <AppText>{t('weekly.intro')}</AppText>
        </View>
        <HeroImage art="saptamana" variant="thumb" />
      </View>
      <View>
        {atThisWeek ? (
          <AppText variant="caption" color="muted" align="center">
            {t('weekly.thisWeek')}
          </AppText>
        ) : null}
        <Stepper
          value={range}
          previousLabel={t('weekly.previous')}
          nextLabel={t('weekly.next')}
          nextDisabled={atThisWeek}
          onPrevious={() => setWeekStart(addDays(weekStart, -7))}
          onNext={() => setWeekStart(addDays(weekStart, 7))}
        />
      </View>
      {noData ? (
        <AppText color="muted">{t('weekly.empty')}</AppText>
      ) : (
        <>
          <Part heading={t('weekly.food.heading')}>
            {food.status === 'loading' ? loading() : null}
            {food.status === 'error' ? failed(food.error, reloadFood) : null}
            {food.status === 'ready' && lines.length === 0 ? (
              <AppText color="muted">{t('weekly.food.empty')}</AppText>
            ) : null}
            {foodLines.map((line) => (
              <AppText key={line.key}>{line.text}</AppText>
            ))}
            <FoodDays reads={foodSeriesReads} weekStart={weekStart} accountId={accountId} />
          </Part>
          <Part heading={t('weekly.strength.heading')}>
            {strength.status === 'loading' ? loading() : null}
            {strength.status === 'error' ? failed(strength.error, reloadStrength) : null}
            {strength.status === 'ready' && (week === null || week.sessionCount === 0) ? (
              <AppText color="muted">{t('weekly.strength.empty')}</AppText>
            ) : null}
            {strengthLines.map((line) => (
              <AppText key={line}>{line}</AppText>
            ))}
            <StrengthSessions
              weekStart={weekStart}
              accountId={accountId}
              fallback={<StrengthDays reads={strengthSeriesReads} weekStart={weekStart} accountId={accountId} />}
            />
          </Part>
          {food.status === 'ready' && strength.status === 'ready' ? (
            <SavePicture key={weekStart} range={range} lines={[...foodLines.map((l) => l.text), ...strengthLines]} />
          ) : null}
        </>
      )}
    </Screen>
  );
}

/** The button and the card it captures: the web picture's title, week and lines, in the theme's colours. */
function SavePicture({ range, lines }: { range: string; lines: ReadonlyArray<string> }) {
  const theme = useTheme();
  const card = useRef<ComponentRef<typeof View>>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const save = async () => {
    setBusy(true);
    setFailed(false);
    setFailed(!(await sharePicture(card, t('weekly.picture.file'))));
    setBusy(false);
  };
  return (
    <>
      <Button variant="primary" label={t('weekly.picture.save')} disabled={busy} onPress={() => void save()} />
      {failed ? (
        <AppText color="muted" accessibilityRole="alert">
          {t('weekly.picture.failed')}
        </AppText>
      ) : null}
      {/* Drawn but not shown: the capture draws the card itself, whatever its parent's opacity. */}
      <View
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{ position: 'absolute', left: 0, right: 0, bottom: 0, opacity: 0 }}
      >
        <View
          ref={card}
          collapsable={false}
          style={{ backgroundColor: theme.colors.surface100, padding: theme.spacing.space6, gap: theme.spacing.space2 }}
        >
          <AppText variant="title">{t('weekly.title')}</AppText>
          <AppText color="muted">{range}</AppText>
          {lines.map((line) => (
            <AppText key={line}>{line}</AppText>
          ))}
        </View>
      </View>
    </>
  );
}
