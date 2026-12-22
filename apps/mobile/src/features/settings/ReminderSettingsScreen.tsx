// SCR-112 Meal reminders (F-040 on F-009; web: apps/web/src/domains/identity/ui/ReminderSettingsScreen.tsx): the person
// sets, changes and switches off the meal reminder. Each save is one idempotent command on the revision read; a refused
// value is shown as a typed field problem, nothing is clamped (QG-15). A saved preference is only an opt-in: the app
// sends nothing and asks for no notification permission.
import {
  NOTIFICATION_CHANNELS,
  preferenceProblemKey,
  validatePreference,
  WEEKDAYS,
  type NotificationChannel,
  type NotificationPreference,
  type PreferenceField,
  type PreferenceProblem,
  type Weekday,
} from '@reps/domain-identity';
import { LOCALE, t } from '@reps/i18n';
import { tReminders, tRemindersText } from '@reps/i18n/reminders';
import type { OperationId } from '@reps/shared/ids';
import { deviceZone } from '@reps/shared/time';
import { AppText, Button, Checkbox, ChoiceGroup, ErrorCaption, Screen, TextField, useTheme } from '@reps/ui-native';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { newOperationId } from '../../platform/features.ts';
import { useAccount, useSession } from '../../session/session.tsx';
import { readFailureText } from '../read-failure.ts';
import { settingsBack } from './back.ts';
import { LoadingLine } from '../ui.tsx';

type Status = 'saved' | 'switchedOff' | 'stale' | 'failed' | null;
const KIND = 'meal_reminder' as const;
const FIELDS: ReadonlyArray<PreferenceField> = [
  'kind',
  'localTime',
  'timeZone',
  'weekdays',
  'channel',
  'enabled',
  'baseRevision',
];
const isField = (name: string): name is PreferenceField => FIELDS.some((f) => f === name);

/** The weekday's full name in ro-RO; 2024-01-01 was a Monday, so day `n` is that date plus `n - 1`. */
const weekdayName = (day: Weekday): string =>
  new Intl.DateTimeFormat(LOCALE, { weekday: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2024, 0, day)));

export function ReminderSettingsScreen() {
  const theme = useTheme();
  const { identity } = useSession();
  const accountId = useAccount().id;
  const [stored, setStored] = useState<NotificationPreference | null | undefined>(undefined);
  const [failed, setFailed] = useState<{ error: { readonly kind: string } } | null>(null);
  const [reads, setReads] = useState(0);
  const [time, setTime] = useState('');
  const [days, setDays] = useState<ReadonlyArray<Weekday>>(WEEKDAYS);
  const [channel, setChannel] = useState<NotificationChannel>('email');
  const [problems, setProblems] = useState<ReadonlyArray<PreferenceProblem>>([]);
  const [status, setStatus] = useState<Status>(null);
  const [busy, setBusy] = useState(false);
  // One operation id per intended action: a retry of an unconfirmed save resends the same id (BR-019).
  const attempt = useRef<{ key: string; id: OperationId } | null>(null);

  useEffect(() => {
    let live = true;
    void identity.getNotificationPreferences().then((read) => {
      if (!live) return;
      if (!read.ok) return setFailed({ error: read.error });
      setFailed(null);
      const row = read.value.find((p) => p.kind === KIND) ?? null;
      setStored(row);
      if (row) {
        setTime(row.localTime);
        setDays(row.weekdays);
        setChannel(row.channel);
      }
    });
    return () => {
      live = false;
    };
  }, [identity, reads]);

  const zone = stored?.timeZone ?? deviceZone();

  const send = async (raw: Parameters<typeof validatePreference>[0], done: Status) => {
    const valid = validatePreference(raw);
    if (!valid.ok) {
      setProblems([valid.error]);
      setStatus(null);
      return;
    }
    setProblems([]);
    const baseRevision = stored?.revision ?? 0;
    const key = JSON.stringify([valid.value, baseRevision]);
    if (attempt.current?.key !== key) attempt.current = { key, id: newOperationId() };
    setBusy(true);
    const sent = await identity.saveNotificationPreference(
      { draft: valid.value, baseRevision },
      { operationId: attempt.current.id, accountId },
    );
    setBusy(false);
    if (sent.ok) {
      attempt.current = null;
      setStatus(done);
      setReads((n) => n + 1);
    } else if (sent.error.kind === 'invalid' && isField(sent.error.field)) {
      attempt.current = null;
      setProblems([{ kind: 'invalid', field: sent.error.field, code: sent.error.code }]);
      setStatus(null);
    } else if (sent.error.kind === 'stale_revision') {
      attempt.current = null;
      setStatus('stale');
      setReads((n) => n + 1);
    } else setStatus('failed');
  };

  const save = () =>
    void send({ kind: KIND, localTime: time, timeZone: zone, weekdays: days, channel, enabled: true }, 'saved');
  const switchOff = () => {
    if (!stored) return;
    void send({ ...stored, enabled: false }, 'switchedOff');
  };

  const title = (
    <AppText accessibilityRole="header" variant="title">
      {tReminders('reminders.title')}
    </AppText>
  );
  const back = <Button variant="secondary" label={t('action.back')} onPress={settingsBack} />;
  if (failed) {
    return (
      <Screen scroll>
        {back}
        {title}
        <AppText accessibilityRole="alert">{readFailureText(failed.error)}</AppText>
        <Button variant="secondary" label={t('action.retry')} onPress={() => setReads((n) => n + 1)} />
      </Screen>
    );
  }
  if (stored === undefined) {
    return (
      <Screen scroll>
        {back}
        {title}
        <LoadingLine />
      </Screen>
    );
  }
  const messageOf = (field: PreferenceField): string | undefined => {
    const found = problems.find((p) => p.field === field);
    return found ? tRemindersText(preferenceProblemKey(found)) : undefined;
  };
  const errorOf = (field: PreferenceField): { errorText: string } | Record<string, never> => {
    const message = messageOf(field);
    return message === undefined ? {} : { errorText: message };
  };
  const weekdaysError = messageOf('weekdays');
  // A refused field with no control of its own is still shown.
  const otherProblems = problems.filter((p) => !['localTime', 'weekdays', 'channel'].includes(p.field));
  const toggle = (day: Weekday, on: boolean) => setDays(WEEKDAYS.filter((d) => (d === day ? on : days.includes(d))));
  const stateKey =
    stored === null ? 'reminders.state.none' : stored.enabled ? 'reminders.state.on' : 'reminders.state.off';
  return (
    <Screen scroll>
      {back}
      {title}
      <AppText>{tReminders('reminders.intro')}</AppText>
      <AppText>{tReminders('reminders.appWorks')}</AppText>
      <AppText accessibilityLiveRegion="polite">{tReminders(stateKey)}</AppText>
      {otherProblems.map((p) => (
        <ErrorCaption key={p.field} text={tRemindersText(preferenceProblemKey(p))} />
      ))}
      <TextField
        label={tReminders('reminders.field.time')}
        value={time}
        onChangeText={setTime}
        keyboardType="numbers-and-punctuation"
        autoComplete="off"
        {...errorOf('localTime')}
      />
      <AppText variant="caption" color="muted">
        {tReminders('reminders.field.timeHint')}
      </AppText>
      <View style={{ gap: theme.spacing.space2 }}>
        <AppText variant="caption" color="muted">
          {tReminders('reminders.field.weekdays')}
        </AppText>
        {WEEKDAYS.map((day) => (
          <Checkbox
            key={day}
            label={weekdayName(day)}
            checked={days.includes(day)}
            onChange={(on) => toggle(day, on)}
          />
        ))}
        {weekdaysError ? <ErrorCaption text={weekdaysError} /> : null}
      </View>
      <ChoiceGroup<NotificationChannel>
        legend={tReminders('reminders.field.channel')}
        value={channel}
        options={NOTIFICATION_CHANNELS.map((value) => ({ value, label: tReminders(`reminders.channel.${value}`) }))}
        onChange={setChannel}
        {...errorOf('channel')}
      />
      <AppText>{tReminders('reminders.zone', { zone })}</AppText>
      <Button label={tReminders('reminders.save')} disabled={busy} onPress={save} />
      {stored?.enabled ? (
        <Button variant="secondary" label={tReminders('reminders.switchOff')} disabled={busy} onPress={switchOff} />
      ) : null}
      {status !== null ? (
        <AppText accessibilityRole="alert" accessibilityLiveRegion="polite">
          {tReminders(
            status === 'failed'
              ? 'reminders.notSaved'
              : status === 'saved'
                ? 'reminders.saved'
                : status === 'switchedOff'
                  ? 'reminders.switchedOff'
                  : 'reminders.stale',
          )}
        </AppText>
      ) : null}
    </Screen>
  );
}
