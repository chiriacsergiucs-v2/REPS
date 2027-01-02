// SCR-081 Training schedule (F-108 on F-018; web: apps/web/src/domains/strength/ui/ScheduleScreen.tsx): the week as seven
// days, Monday first, each with its type and a sheet for an override of one date. Owner-only. Each save is one command
// with the operation id held across an unconfirmed answer (BR-019); a stale revision reads the week again (BR-020). The
// sheet sets an override with no detail: no source defines the detail payload, so none is invented.
import {
  backendScheduleServer,
  DAY_TYPES,
  OVERRIDE_ACTIONS,
  scheduleProblemKey,
  validateScheduleOverride,
  weekStartOfDate,
  weekView,
  type DayType,
  type OverrideAction,
  type ScheduleDay,
  type ScheduleError,
  type ScheduleOverride,
  type WeekSchedule,
  type WeekViewDay,
} from '@reps/domain-strength';
import { formatCivilDate, t, type MessageKey } from '@reps/i18n';
import { tScheduleRemove } from '@reps/i18n/w2strength';
import { addDays, type CivilDate } from '@reps/shared/time';
import {
  AppText,
  BackControl,
  BottomSheet,
  Button,
  ChoiceGroup,
  ConfirmDialog,
  ErrorCaption,
  Icon,
  Screen,
  Stepper,
  Surface,
  TextButton,
  useTheme,
  DOT_MARK,
} from '@reps/ui-native';
import { useState } from 'react';
import { View } from 'react-native';
import { pendingKey, runWithPending, type CommandError } from '../../platform/journal.ts';
import { useJournalContext } from '../journal-context.ts';
import { confirmDiscard } from '../confirm-discard.ts';
import { strengthRoutes } from '../routes.ts';
import { useLoad } from '../useLoad.ts';
import { commandText } from './shared.ts';
import { LoadingLine, Section } from '../ui.tsx';
import { RetryBlock } from '../RetryBlock.tsx';

type Sheet = { date: CivilDate; action: OverrideAction | null };

const weekdayKey = (weekday: number) => `schedule.weekday.${weekday}` as MessageKey;
/** Romanian writes weekdays in lowercase inside a sentence. */
const inSentence = (day: string) => day.toLocaleLowerCase('ro-RO');

/** The typed message of a failed save. */
function errorText(error: ScheduleError | CommandError<ScheduleError>): string {
  const key = scheduleProblemKey(error);
  return key ? t(key) : commandText(error as Parameters<typeof commandText>[0]);
}

export function ScheduleScreen() {
  const theme = useTheme();
  const { accountId, today } = useJournalContext();
  const [weekStart, setWeekStart] = useState<CivilDate>(weekStartOfDate(today));
  const [schedule, reload] = useLoad(() => backendScheduleServer.readWeekSchedule(weekStart), {
    key: accountId === null ? null : `${accountId}|schedule|${weekStart}`,
    onUnauthenticated: strengthRoutes.signIn,
  });
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [saving, setSaving] = useState(false);
  const [removing, setRemoving] = useState<{ override: ScheduleOverride; day: string } | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [sheetProblem, setSheetProblem] = useState<string | null>(null);
  const [status, setStatus] = useState('');
  if (accountId === null) return null;

  /** The text of a failed save; a stale or missing row reads the week again. */
  const failed = (error: CommandError<ScheduleError>): string => {
    if (error.kind === 'unauthenticated') strengthRoutes.signIn();
    if (error.kind === 'stale_revision') reload();
    if (error.kind === 'not_found') {
      reload();
      return tScheduleRemove('schedule.error.gone');
    }
    return errorText(error);
  };

  const removeOverride = async (override: ScheduleOverride) => {
    if (saving) return;
    setProblem(null);
    setStatus('');
    setSaving(true);
    const input = { override, baseRevision: override.revision };
    const done = await runWithPending<Pick<ScheduleOverride, 'date' | 'action'>, ScheduleError>(
      pendingKey(accountId, 'schedule-override-remove', `${override.date}|${override.action}`),
      { date: override.date, action: override.action, baseRevision: override.revision },
      (operationId) => backendScheduleServer.removeScheduleOverride(input, { operationId, accountId }),
    );
    setSaving(false);
    if (!done.ok) return setProblem(failed(done.error));
    reload();
    setStatus(tScheduleRemove('schedule.override.removed'));
  };

  const saveDay = async (view: WeekViewDay, dayType: DayType) => {
    if (saving) return;
    setProblem(null);
    setStatus('');
    setSaving(true);
    const baseRevision = view.day?.revision ?? 0;
    const day = {
      weekday: view.weekday,
      dayType,
      ...(view.day?.plannedRoutineId ? { plannedRoutineId: view.day.plannedRoutineId } : {}),
    };
    const done = await runWithPending<ScheduleDay, ScheduleError>(
      pendingKey(accountId, 'schedule-day', String(view.weekday)),
      { day, baseRevision },
      (operationId) => backendScheduleServer.saveScheduleDay({ day, baseRevision }, { operationId, accountId }),
    );
    setSaving(false);
    if (!done.ok) return setProblem(failed(done.error));
    reload();
    setStatus(t('schedule.saved'));
  };

  const saveOverride = async (current: Sheet, week: WeekSchedule) => {
    if (saving) return;
    setSheetProblem(null);
    const checked = validateScheduleOverride({ date: current.date, action: current.action }, week.days);
    if (!checked.ok) return setSheetProblem(errorText(checked.error));
    const override = checked.value;
    const baseRevision =
      week.overrides.find((o) => o.date === override.date && o.action === override.action)?.revision ?? 0;
    setSaving(true);
    const done = await runWithPending<ScheduleOverride, ScheduleError>(
      pendingKey(accountId, 'schedule-override', `${override.date}|${override.action}`),
      { override, baseRevision },
      (operationId) =>
        backendScheduleServer.setScheduleOverride({ override, baseRevision }, { operationId, accountId }),
    );
    setSaving(false);
    if (!done.ok) return setSheetProblem(failed(done.error));
    setSheet(null);
    reload();
    setStatus(t('schedule.saved'));
  };

  const week = schedule.status === 'ready' ? schedule.value : null;
  const view = week ? weekView(week) : null;
  const sheetDay = sheet && view ? view.find((d) => d.date === sheet.date) : undefined;
  // A chosen action that is not saved is dropped only after a yes; a tap outside keeps the sheet open then.
  const chosen = sheet !== null && sheet.action !== null;
  const closeSheet = () => {
    if (saving) return;
    if (chosen) confirmDiscard(() => setSheet(null));
    else setSheet(null);
  };

  const weekText = t('schedule.week', {
    start: formatCivilDate(weekStart, 'dayMonth'),
    end: formatCivilDate(addDays(weekStart, 6), 'dayMonth'),
  });
  return (
    <Screen scroll>
      <BackControl label={t('action.back')} onPress={strengthRoutes.back} />
      <AppText accessibilityRole="header" variant="title">
        {t('schedule.title')}
      </AppText>
      <AppText>{t('schedule.intro')}</AppText>
      <Surface
        style={{
          gap: theme.spacing.space2,
          padding: theme.spacing.space2 + theme.spacing.space1,
          alignItems: 'stretch',
        }}
      >
        <Stepper
          header
          value={weekText}
          previousLabel={t('schedule.weekPrev')}
          nextLabel={t('schedule.weekNext')}
          onPrevious={() => setWeekStart(addDays(weekStart, -7))}
          onNext={() => setWeekStart(addDays(weekStart, 7))}
        />
        {weekStart === weekStartOfDate(today) ? (
          <View
            style={{
              alignSelf: 'center',
              flexDirection: 'row',
              alignItems: 'center',
              gap: theme.spacing.space2,
              borderRadius: theme.radius.pill,
              backgroundColor: `${theme.colors.brand}1a`,
              paddingHorizontal: theme.spacing.space4,
              paddingVertical: theme.spacing.space1,
            }}
          >
            <Icon name="calendar" color={theme.colors.focus} />
            <AppText color="focus" weight="700">
              {t('schedule.weekThis')}
            </AppText>
          </View>
        ) : (
          <View style={{ alignSelf: 'center' }}>
            <TextButton
              icon="calendar"
              label={t('schedule.weekNow')}
              onPress={() => setWeekStart(weekStartOfDate(today))}
            />
          </View>
        )}
      </Surface>
      <Section>
        {sheetDay ? null : problem ? <ErrorCaption text={problem} /> : null}
        {sheetDay ? null : <AppText accessibilityLiveRegion="polite">{saving ? t('state.saving') : status}</AppText>}
        {schedule.status === 'loading' ? <LoadingLine /> : null}
        {schedule.status === 'error' ? <RetryBlock text={t('schedule.loadFailed')} onRetry={reload} /> : null}
        {view?.map((entry) => {
          const dayName = t(weekdayKey(entry.weekday));
          const dateText = formatCivilDate(entry.date, 'dayMonth');
          const dayType = entry.day?.dayType ?? 'unset';
          const tone = dayType === 'hard' ? 'focus' : dayType === 'easy' ? 'fresh' : 'muted';
          return (
            <Surface
              key={entry.date}
              style={{ gap: theme.spacing.space2 + theme.spacing.space1, padding: theme.spacing.space4 }}
            >
              <View
                style={{
                  flexDirection: 'row',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: theme.spacing.space2,
                }}
              >
                <View style={{ gap: theme.spacing.space2, flexShrink: 1 }}>
                  <AppText accessibilityRole="header">{[dayName, dateText].join(' ')}</AppText>
                  <View
                    style={{
                      alignSelf: 'flex-start',
                      borderRadius: theme.radius.pill,
                      backgroundColor: `${theme.colors[tone]}1f`,
                      paddingHorizontal: theme.spacing.space2 + theme.spacing.space1,
                      paddingVertical: theme.spacing.space1,
                    }}
                  >
                    <AppText variant="caption" color={tone} weight="700">
                      {[DOT_MARK, t(`schedule.dayType.${dayType}`)].join(' ')}
                    </AppText>
                  </View>
                </View>
                <Button
                  variant="secondary"
                  label={t('schedule.changeShort')}
                  accessibilityLabel={t('schedule.changeDay', { day: inSentence(dayName), date: dateText })}
                  onPress={() => {
                    setSheetProblem(null);
                    setProblem(null);
                    setStatus('');
                    setSheet({ date: entry.date, action: null });
                  }}
                />
              </View>
              {entry.overrides.map((o) => (
                <View
                  key={o.action}
                  style={{
                    gap: theme.spacing.space2,
                    borderTopWidth: 1,
                    borderTopColor: theme.colors.cardBorder,
                    paddingTop: theme.spacing.space2 + theme.spacing.space1,
                    alignItems: 'flex-start',
                  }}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.space2 }}>
                    <Icon name="info" color={theme.colors.focus} />
                    <AppText variant="caption" color="focus">
                      {t('schedule.override.on', {
                        day: dayName,
                        status: inSentence(t(`schedule.status.${o.action}`)),
                      })}
                    </AppText>
                  </View>
                  <Button
                    variant="dangerSoft"
                    icon="close"
                    label={t('schedule.override.drop')}
                    accessibilityLabel={tScheduleRemove('schedule.override.remove', {
                      action: t(`schedule.action.${o.action}`),
                      day: inSentence(dayName),
                    })}
                    disabled={saving}
                    onPress={() => setRemoving({ override: o, day: dayName })}
                  />
                </View>
              ))}
            </Surface>
          );
        })}
      </Section>
      <ConfirmDialog
        open={removing !== null}
        title={
          removing
            ? tScheduleRemove('schedule.override.removeConfirm', {
                action: t(`schedule.action.${removing.override.action}`),
                day: inSentence(removing.day),
              })
            : ''
        }
        confirmLabel={tScheduleRemove('schedule.override.removeYes')}
        cancelLabel={t('action.cancel')}
        tone="danger"
        onConfirm={() => {
          setRemoving(null);
          if (removing) void removeOverride(removing.override);
        }}
        onCancel={() => setRemoving(null)}
      />
      <BottomSheet
        open={sheet !== null && sheetDay !== undefined}
        title={
          sheetDay
            ? t('schedule.sheet.title', {
                day: inSentence(t(weekdayKey(sheetDay.weekday))),
                date: formatCivilDate(sheetDay.date, 'dayMonth'),
              })
            : t('schedule.title')
        }
        onClose={closeSheet}
        closeOnBackdrop={!chosen}
        disabled={saving}
        footer={
          <View style={{ gap: theme.spacing.space2 }}>
            <Button
              label={t('schedule.sheet.save')}
              disabled={saving}
              onPress={() => (week && sheet ? void saveOverride(sheet, week) : undefined)}
            />
            <Button variant="secondary" label={t('action.cancel')} disabled={saving} onPress={closeSheet} />
          </View>
        }
      >
        {sheetDay ? (
          <ChoiceGroup<DayType>
            legend={t('schedule.dayType.legend', { day: inSentence(t(weekdayKey(sheetDay.weekday))) })}
            layout="stack"
            value={sheetDay.day?.dayType ?? null}
            options={DAY_TYPES.map((type) => ({ value: type, label: t(`schedule.dayType.${type}`) }))}
            disabled={saving}
            onChange={(type) => void saveDay(sheetDay, type)}
          />
        ) : null}
        {sheetDay && problem ? <ErrorCaption text={problem} /> : null}
        {sheetDay ? <AppText accessibilityLiveRegion="polite">{saving ? t('state.saving') : status}</AppText> : null}
        <AppText>{t('schedule.sheet.note')}</AppText>
        {sheetDay && sheetDay.overrides.length > 0 ? (
          <>
            <AppText accessibilityRole="header">{t('schedule.sheet.current')}</AppText>
            {sheetDay.overrides.map((o) => (
              <AppText key={o.action}>{t(`schedule.status.${o.action}`)}</AppText>
            ))}
          </>
        ) : null}
        <ChoiceGroup<OverrideAction>
          legend={t('schedule.sheet.legend')}
          layout="stack"
          value={sheet?.action ?? null}
          options={OVERRIDE_ACTIONS.map((action) => ({ value: action, label: t(`schedule.action.${action}`) }))}
          onChange={(action) => (sheet ? setSheet({ ...sheet, action }) : undefined)}
        />
        {sheetProblem ? <ErrorCaption text={sheetProblem} /> : null}
      </BottomSheet>
    </Screen>
  );
}
