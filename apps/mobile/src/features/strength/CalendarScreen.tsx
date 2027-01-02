// The native calendar (F-045 Completed workout calendar; web: SCR-023): a Monday-first month grid that marks the dates with at
// least one confirmed, live session of the athlete (BR-042), and the sessions of a chosen date. Drafts are never marked
// (AC-F045-04); the counts come from the owner-only view `strength_calendar_days` (D-409). A date with exactly one session
// opens it; otherwise the date's sessions are listed (UI-D10). Each result is kept with the account it answers for.
import { exercisesText } from '@reps/app-core/strength';
import { formatCivilDate, formatMonth, LOCALE, t } from '@reps/i18n';
import { lastDayOf, monthGrid, sessionExerciseNames, strengthData, type CalendarDay } from '@reps/domain-strength';
import { addMonths, type CivilDate, type CivilMonth } from '@reps/shared/time';
import {
  AppText,
  BackControl,
  CHECK_MARK,
  DOT_MARK,
  List,
  ListRow,
  MIN_TARGET,
  Surface,
  Screen,
  StatusBanner,
  Stepper,
  useAnnounce,
  useTheme,
  HeroImage,
} from '@reps/ui-native';
import { readFailureText } from '../read-failure.ts';
import { useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useJournalContext } from '../journal-context.ts';
import { strengthRoutes } from '../routes.ts';
import { useLoad } from '../useLoad.ts';
import { RetryBlock } from '../RetryBlock.tsx';
import { pluralText, setsText } from './shared.ts';
import { LoadingLine } from '../ui.tsx';

/** Monday first (1 Jan 2024 is a Monday): the short name is shown, the full name is the header's accessibility name. */
const WEEKDAYS = [1, 2, 3, 4, 5, 6, 7].map((d) => {
  const day = new Date(Date.UTC(2024, 0, d));
  const name = (weekday: 'short' | 'long') => new Intl.DateTimeFormat(LOCALE, { weekday, timeZone: 'UTC' }).format(day);
  return { short: name('short'), long: name('long') };
});

/** "7 decembrie": the day's name within the shown month. */
function dayName(date: CivilDate): string {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  return new Intl.DateTimeFormat(LOCALE, { timeZone: 'UTC', day: 'numeric', month: 'long' }).format(
    new Date(Date.UTC(y, m - 1, d)),
  );
}

export function CalendarScreen({ month }: { month: CivilMonth }) {
  const theme = useTheme();
  const { accountId, today } = useJournalContext();
  const [chosen, setChosen] = useState<CivilDate | null>(null);
  const [days, reloadDays] = useLoad(() => strengthData.calendarDays(month), {
    key: accountId === null ? null : `${accountId}|calendar|${month}`,
    onUnauthenticated: strengthRoutes.signIn,
  });
  const [sessions, reloadSessions] = useLoad(() => strengthData.listSessions(chosen, chosen), {
    key: accountId === null || chosen === null ? null : `${accountId}|day|${chosen}`,
    onUnauthenticated: strengthRoutes.signIn,
  });
  const [message, setMessage] = useState<string | null>(null);
  // The single-session read is keyed like the other reads: it answers for the account and the date it was started for, and
  // an answer for another account or an older tap is dropped (it never opens a session of another person or day).
  const openSeq = useRef(0);
  const current = useRef(accountId);
  useEffect(() => {
    current.current = accountId;
  });

  // The chosen day and its message belong to the shown month; another month starts without them.
  const [shownMonth, setShownMonth] = useState(month);
  if (shownMonth !== month) {
    setShownMonth(month);
    setChosen(null);
    setMessage(null);
  }
  // A tap still being read for the month left behind is dropped.
  useEffect(() => {
    openSeq.current += 1;
  }, [month]);

  // The chosen day is spoken once its sessions answered, with "nothing logged" for an empty day (a failed read speaks
  // through its banner).
  useAnnounce(
    chosen && sessions.status === 'ready'
      ? [formatCivilDate(chosen, 'long'), ...(sessions.value.length === 0 ? [t('calendar.noLogged')] : [])].join(', ')
      : null,
  );

  if (accountId === null) return null;
  const list: CalendarDay[] | null = days.status === 'ready' ? days.value : null;
  const counts = new Map(list ? list.map((d) => [d.date, d.sessionCount] as const) : []);
  const inMonth = list !== null && list.some((d) => d.date >= `${month}-01` && d.date <= lastDayOf(month));

  const open = async (date: CivilDate, count: number) => {
    setMessage(null);
    const seq = ++openSeq.current;
    if (count === 1) {
      const found = await strengthData.listSessions(date, date);
      if (openSeq.current !== seq || current.current !== accountId) return;
      if (!found.ok && found.error.kind === 'unauthenticated') return strengthRoutes.signIn();
      const only = found.ok && found.value.length === 1 ? found.value[0] : undefined;
      if (only) return strengthRoutes.session(only.id);
      if (!found.ok) return setMessage(t('error.generic'));
    }
    setChosen(date);
  };

  return (
    <Screen scroll>
      <BackControl label={t('action.back')} onPress={strengthRoutes.back} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.space4 }}>
        <HeroImage art="calendar" variant="thumb" />
        <View style={{ flex: 1 }}>
          <AppText variant="title">{t('calendar.title')}</AppText>
          <AppText color="muted">{t('calendar.subtitle')}</AppText>
        </View>
      </View>
      <Stepper
        value={formatMonth(month)}
        previousLabel={t('date.prevMonth')}
        nextLabel={t('date.nextMonth')}
        onPrevious={() => strengthRoutes.setMonth(addMonths(month, -1))}
        onNext={() => strengthRoutes.setMonth(addMonths(month, 1))}
      />
      {days.status === 'loading' ? <LoadingLine /> : null}
      {days.status === 'error' ? (
        <RetryBlock
          text={readFailureText(
            days.error,
            t(days.error.kind === 'offline' ? 'calendar.offlineNotLoaded' : 'calendar.loadFailed'),
          )}
          onRetry={reloadDays}
        />
      ) : null}
      {message ? <StatusBanner tone="error" message={message} /> : null}
      {list ? (
        <Surface style={{ padding: theme.spacing.space4 }}>
          <View accessibilityRole="grid" style={{ gap: theme.spacing.space1 }}>
            <View style={{ flexDirection: 'row' }}>
              {WEEKDAYS.map((w) => (
                <View key={w.long} accessible accessibilityLabel={w.long} style={{ flex: 1, alignItems: 'center' }}>
                  <AppText variant="caption" color="muted">
                    {w.short}
                  </AppText>
                </View>
              ))}
            </View>
            {monthGrid(month).map((week, i) => (
              <View key={i} style={{ flexDirection: 'row', gap: theme.spacing.space1 }}>
                {week.map((date, j) => {
                  if (!date) return <View key={j} style={{ flex: 1 }} />;
                  const n = counts.get(date) ?? 0;
                  const day =
                    n > 0
                      ? pluralText(t('calendar.dayCount', { date: dayName(date), n: String(n) }), n)
                      : dayName(date);
                  const label = date === today ? [day, t('date.today')].join(', ') : day;
                  return (
                    <Pressable
                      key={j}
                      accessibilityRole="button"
                      accessibilityLabel={label}
                      accessibilityState={{ selected: chosen === date }}
                      onPress={() => void open(date, n)}
                      style={({ pressed }) => ({
                        flex: 1,
                        minHeight: MIN_TARGET,
                        alignItems: 'center',
                        justifyContent: 'center',
                        borderRadius: theme.radius.md,
                        borderWidth: date === today || chosen === date ? 2 : 0,
                        borderColor: theme.colors.focus,
                        backgroundColor: n > 0 ? theme.colors.surface200 : 'transparent',
                        opacity: pressed ? 0.8 : 1,
                      })}
                    >
                      <AppText color={n > 0 ? 'focus' : 'ink'}>{String(Number(date.slice(8)))}</AppText>
                      {/* The dot marks a day with a workout without colour; the count is in the name. */}
                      {n > 0 ? (
                        <AppText variant="caption" color="focus">
                          {DOT_MARK}
                        </AppText>
                      ) : null}
                      {chosen === date ? (
                        <AppText variant="caption" color="focus">
                          {CHECK_MARK}
                        </AppText>
                      ) : null}
                    </Pressable>
                  );
                })}
              </View>
            ))}
          </View>
        </Surface>
      ) : null}
      {list && !inMonth ? <AppText color="muted">{t('calendar.emptyMonth')}</AppText> : null}
      {chosen ? (
        <View style={{ gap: theme.spacing.space2 }}>
          <AppText variant="body" accessibilityRole="header">
            {sessions.status === 'ready' && sessions.value.length > 0
              ? pluralText(
                  t('calendar.dayCount', { date: formatCivilDate(chosen, 'long'), n: String(sessions.value.length) }),
                  sessions.value.length,
                )
              : formatCivilDate(chosen, 'long')}
          </AppText>
          {sessions.status === 'loading' ? <LoadingLine /> : null}
          {sessions.status === 'error' ? <RetryBlock text={t('error.generic')} onRetry={reloadSessions} /> : null}
          {sessions.status === 'ready' && sessions.value.length === 0 ? (
            <AppText>{t('calendar.noLogged')}</AppText>
          ) : null}
          <Surface style={{ padding: theme.spacing.space4 }}>
            <List>
              {sessions.status === 'ready'
                ? sessions.value.map((s) => (
                    <ListRow
                      icon="dumbbell"
                      key={s.id}
                      title={s.routineName ?? sessionExerciseNames(s.sets)}
                      subtitle={[
                        s.routineName ? sessionExerciseNames(s.sets) : null,
                        exercisesText(s.sets),
                        setsText(s.sets.length),
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                      onPress={() => strengthRoutes.session(s.id)}
                    />
                  ))
                : null}
            </List>
          </Surface>
        </View>
      ) : null}
    </Screen>
  );
}
