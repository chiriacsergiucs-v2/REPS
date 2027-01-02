// SCR-112 Meal reminders (F-040 on F-009; web: apps/web/src/domains/identity/ui/ReminderSettingsScreen.tsx): the person
// sets, changes and switches off the meal reminder. Each save is one idempotent command on the revision read; a refused
// value is shown as a typed field problem, nothing is clamped (QG-15). A saved preference is only an opt-in: the app
// sends nothing and asks for no notification permission.
import {
  NOTIFICATION_CHANNELS,
  REMINDER_KINDS,
  preferenceProblemKey,
  validatePreference,
  WEEKDAYS,
  type NotificationChannel,
  type NotificationPreference,
  type PreferenceField,
  type PreferenceProblem,
  type ReminderKind,
  type Weekday,
} from '@reps/domain-identity';
import { LOCALE, t } from '@reps/i18n';
import { tReminders, tRemindersText } from '@reps/i18n/reminders';
import { deviceZone } from '@reps/shared/time';
import {
  AppText,
  BackControl,
  Button,
  Card,
  Checkbox,
  ChoiceGroup,
  ErrorCaption,
  Screen,
  type SubmitAttempt,
  useSubmitErrors,
  useTheme,
} from '@reps/ui-native';
import { useEffect, useState, type ReactElement } from 'react';
import { View } from 'react-native';
import { pendingKey, runWithPending } from '../../platform/journal.ts';
import { useAccount, useSession } from '../../session/session.tsx';
import { DateField } from '../DateField.tsx';
import { settingsBack } from './back.ts';
import { LoadingLine } from '../ui.tsx';
import { RetryBlock } from '../RetryBlock.tsx';

type Status = 'saved' | 'switchedOff' | 'stale' | 'failed' | null;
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
  const [kind, setKind] = useState<ReminderKind>('meal_reminder');
  const chooser = (
    <ChoiceGroup<ReminderKind>
      legend={tReminders('reminders.field.kind')}
      value={kind}
      options={REMINDER_KINDS.map((value) => ({ value, label: tReminders(`reminders.kind.${value}`) }))}
      onChange={setKind}
    />
  );
  // A new form per kind: nothing typed for one is saved as another.
  return <ReminderForm key={kind} kind={kind} chooser={chooser} />;
}

function ReminderForm({ kind, chooser }: { kind: ReminderKind; chooser: ReactElement }) {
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
  const [attempt, setAttempt] = useState<SubmitAttempt | null>(null);
  const fieldRef = useSubmitErrors(attempt);

  useEffect(() => {
    let live = true;
    void identity.getNotificationPreferences().then((read) => {
      if (!live) return;
      if (!read.ok) return setFailed({ error: read.error });
      setFailed(null);
      const row = read.value.find((p) => p.kind === kind) ?? null;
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
  }, [identity, kind, reads]);

  const zone = stored?.timeZone ?? deviceZone();

  const refuse = (problem: PreferenceProblem) => {
    setProblems([problem]);
    setStatus(null);
    setAttempt({ messages: [tRemindersText(preferenceProblemKey(problem))], field: problem.field });
  };

  const send = async (raw: Parameters<typeof validatePreference>[0], done: Status) => {
    const valid = validatePreference(raw);
    if (!valid.ok) return refuse(valid.error);
    setProblems([]);
    // Cleared so the same answer on this attempt is spoken again.
    setStatus(null);
    const baseRevision = stored?.revision ?? 0;
    const input = { draft: valid.value, baseRevision };
    setBusy(true);
    // The operation id is kept until a definitive answer (`runWithPending`, BR-019).
    const sent = await runWithPending(pendingKey(accountId, 'identity_save_preference', kind), input, (operationId) =>
      identity.saveNotificationPreference(input, { operationId, accountId }),
    );
    setBusy(false);
    if (sent.ok) {
      setStatus(done);
      setReads((n) => n + 1);
    } else if (sent.error.kind === 'invalid' && isField(sent.error.field)) {
      refuse({ kind: 'invalid', field: sent.error.field, code: sent.error.code });
    } else if (sent.error.kind === 'stale_revision') {
      setStatus('stale');
      setReads((n) => n + 1);
    } else setStatus('failed');
  };

  const save = () =>
    void send({ kind, localTime: time, timeZone: zone, weekdays: days, channel, enabled: true }, 'saved');
  const switchOff = () => {
    if (!stored) return;
    void send({ ...stored, enabled: false }, 'switchedOff');
  };

  const title = (
    <AppText accessibilityRole="header" variant="title">
      {tReminders('reminders.title')}
    </AppText>
  );
  const back = <BackControl label={t('action.back')} onPress={settingsBack} />;
  if (failed) {
    return (
      <Screen scroll>
        {back}
        {title}
        <RetryBlock error={failed.error} onRetry={() => setReads((n) => n + 1)} />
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
      {chooser}
      <AppText>{tReminders(kind === 'meal_reminder' ? 'reminders.intro' : `reminders.intro.${kind}`)}</AppText>
      <AppText>{tReminders('reminders.appWorks')}</AppText>
      <AppText accessibilityLiveRegion="polite">{tReminders(stateKey)}</AppText>
      {otherProblems.map((p) => (
        <ErrorCaption key={p.field} text={tRemindersText(preferenceProblemKey(p))} />
      ))}
      <Card>
        <DateField
          label={tReminders('reminders.field.time')}
          mode="time"
          value={time}
          initial="12:00"
          onChange={setTime}
          {...errorOf('localTime')}
        />
        <View style={{ gap: theme.spacing.space2 }}>
          <AppText variant="caption" color="muted">
            {tReminders('reminders.field.weekdays')}
          </AppText>
          {WEEKDAYS.map((day) => (
            <Checkbox
              key={day}
              {...(day === WEEKDAYS[0] ? { ref: fieldRef('weekdays') } : {})}
              label={weekdayName(day)}
              checked={days.includes(day)}
              onChange={(on) => toggle(day, on)}
            />
          ))}
          {weekdaysError ? <ErrorCaption text={weekdaysError} /> : null}
        </View>
        <ChoiceGroup<NotificationChannel>
          ref={fieldRef('channel')}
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
      </Card>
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
