// SCR-112 Meal reminders (Task 110, PT-035; F-040 on F-009; ADR-040): the person sets, changes and switches off the meal
// reminder (time of day, weekdays, channel). Each save is one idempotent command on the revision read (C-ID-20); the
// database refuses a bad value as a typed field problem and this screen shows it, nothing is clamped (QG-15). A saved
// preference is only an opt-in: nothing is sent from here, and the app works the same without one (ADR-040 point 5).
import { useEffect, useRef, useState, type ReactElement } from 'react';
import { newOperationId } from '@reps/backend';
import { LOCALE, t } from '@reps/i18n';
import { tReminders, tRemindersText } from '@reps/i18n/reminders';
import type { AccountId, OperationId } from '@reps/shared/ids';
import {
  Button,
  ChoiceGroup,
  Checkbox,
  ErrorSummary,
  FieldError,
  LoadingState,
  readFailureText,
  TextField,
  useDiscardGuard,
  ReadError,
} from '../../../ui-kit/index.ts';
import type { IdentityData } from '@reps/domain-identity/data';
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
} from '@reps/domain-identity/model';
import './identity.css';

export interface ReminderSettingsScreenProps {
  identity: IdentityData;
  accountId: AccountId;
  /** The device's IANA zone, used for a first save; a stored preference keeps its own zone (ADR-013). */
  deviceZone: string;
}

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
/** The problems with a control on screen; any other one links to the form. */
const SHOWN: ReadonlySet<PreferenceField> = new Set(['localTime', 'weekdays', 'channel']);
const isField = (name: string): name is PreferenceField => FIELDS.some((f) => f === name);

/** The weekday's full name in ro-RO; 2024-01-01 was a Monday, so day `n` is that date plus `n - 1`. */
const weekdayName = (day: Weekday): string =>
  new Intl.DateTimeFormat(LOCALE, { weekday: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2024, 0, day)));

const formKey = (time: string, days: ReadonlyArray<Weekday>, channel: NotificationChannel): string =>
  JSON.stringify([time, [...days].sort(), channel]);

export function ReminderSettingsScreen(props: ReminderSettingsScreenProps): ReactElement {
  const [kind, setKind] = useState<ReminderKind>('meal_reminder');
  const chooser = (
    <ChoiceGroup<ReminderKind>
      id="reminders-kind"
      legend={tReminders('reminders.field.kind')}
      value={kind}
      options={REMINDER_KINDS.map((value) => ({ value, label: tReminders(`reminders.kind.${value}`) }))}
      onChange={setKind}
    />
  );
  // A new form per kind: nothing typed for one is saved as another.
  return <ReminderForm key={kind} {...props} kind={kind} chooser={chooser} />;
}

function ReminderForm({
  identity,
  accountId,
  deviceZone,
  kind,
  chooser,
}: ReminderSettingsScreenProps & { kind: ReminderKind; chooser: ReactElement }): ReactElement {
  const [stored, setStored] = useState<NotificationPreference | null | undefined>(undefined);
  const [failed, setFailed] = useState<{ error: { readonly kind: string } } | null>(null);
  const [reads, setReads] = useState(0);
  const [time, setTime] = useState('');
  const [days, setDays] = useState<ReadonlyArray<Weekday>>(WEEKDAYS);
  const [channel, setChannel] = useState<NotificationChannel>('email');
  // What the form showed or saved last: anything else is input a leave would lose.
  const [baseline, setBaseline] = useState(() => formKey('', WEEKDAYS, 'email'));
  const discard = useDiscardGuard(formKey(time, days, channel) !== baseline);
  const [problems, setProblems] = useState<ReadonlyArray<PreferenceProblem>>([]);
  const [status, setStatus] = useState<Status>(null);
  const [busy, setBusy] = useState(false);
  // One operation id per intended action: a retry of an unconfirmed save resends the same id (BR-019).
  const attempt = useRef<{ key: string; id: OperationId } | null>(null);

  useEffect(() => {
    document.title = `${tReminders('reminders.title')} · ${t('shell.wordmark')}`;
  }, []);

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
        setBaseline(formKey(row.localTime, row.weekdays, row.channel));
      }
    });
    return () => {
      live = false;
    };
  }, [identity, kind, reads]);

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
      if (done === 'saved') setBaseline(formKey(time, days, channel));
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
    void send(
      { kind, localTime: time, timeZone: stored?.timeZone ?? deviceZone, weekdays: days, channel, enabled: true },
      'saved',
    );
  const switchOff = () => {
    if (!stored) return;
    void send({ ...stored, enabled: false }, 'switchedOff');
  };

  const heading = (
    <h1 tabIndex={-1} className="screen__title">
      {tReminders('reminders.title')}
    </h1>
  );
  if (failed) {
    return (
      <div className="screen reminders">
        {heading}
        <ReadError text={readFailureText(failed.error)} onRetry={() => setReads((n) => n + 1)} />
      </div>
    );
  }
  if (stored === undefined) {
    return (
      <div className="screen reminders" aria-busy="true">
        {heading}
        <LoadingState rows={3} />
      </div>
    );
  }
  const messageOf = (field: PreferenceField): string | undefined => {
    const found = problems.find((p) => p.field === field);
    return found ? tRemindersText(preferenceProblemKey(found)) : undefined;
  };
  const errorOf = (field: PreferenceField): { error: string } | Record<string, never> => {
    const message = messageOf(field);
    return message === undefined ? {} : { error: message };
  };
  const weekdaysError = messageOf('weekdays');
  const toggle = (day: Weekday, on: boolean) => setDays(WEEKDAYS.filter((d) => (d === day ? on : days.includes(d))));
  const stateKey =
    stored === null ? 'reminders.state.none' : stored.enabled ? 'reminders.state.on' : 'reminders.state.off';
  return (
    <div className="screen reminders">
      {heading}
      {chooser}
      <p>{tReminders(kind === 'meal_reminder' ? 'reminders.intro' : `reminders.intro.${kind}`)}</p>
      <p>{tReminders('reminders.appWorks')}</p>
      <p role="status">{tReminders(stateKey)}</p>
      <ErrorSummary
        problems={problems.map((p) => ({
          fieldId: SHOWN.has(p.field) ? `reminders-${p.field}` : 'reminders-form',
          message: tRemindersText(preferenceProblemKey(p)),
        }))}
      />
      <form
        className="card"
        id="reminders-form"
        onSubmit={(event) => {
          event.preventDefault();
          if (!busy) save();
        }}
        noValidate
      >
        <TextField
          id="reminders-localTime"
          label={tReminders('reminders.field.time')}
          hint={tReminders('reminders.field.timeHint')}
          value={time}
          onChange={setTime}
          inputMode="numeric"
          autoComplete="off"
          {...errorOf('localTime')}
        />
        <fieldset
          id="reminders-weekdays"
          className="field"
          {...(weekdaysError ? { 'aria-invalid': true, 'aria-describedby': 'reminders-weekdays-error' } : {})}
        >
          <legend className="field__label">{tReminders('reminders.field.weekdays')}</legend>
          <div className="reminders__days">
            {WEEKDAYS.map((day) => (
              <Checkbox
                key={day}
                label={weekdayName(day)}
                checked={days.includes(day)}
                onChange={(on) => toggle(day, on)}
              />
            ))}
          </div>
          {weekdaysError ? <FieldError id="reminders-weekdays-error" message={weekdaysError} /> : null}
        </fieldset>
        <ChoiceGroup<NotificationChannel>
          id="reminders-channel"
          legend={tReminders('reminders.field.channel')}
          value={channel}
          options={NOTIFICATION_CHANNELS.map((value) => ({ value, label: tReminders(`reminders.channel.${value}`) }))}
          onChange={setChannel}
          {...errorOf('channel')}
        />
        <p>{tReminders('reminders.zone', { zone: stored?.timeZone ?? deviceZone })}</p>
        <Button variant="primary" type="submit" busy={busy}>
          {tReminders('reminders.save')}
        </Button>
        {stored?.enabled ? (
          <Button variant="secondary" busy={busy} onPress={switchOff}>
            {tReminders('reminders.switchOff')}
          </Button>
        ) : null}
      </form>
      <p role="status">
        {status === null
          ? ''
          : status === 'failed'
            ? tReminders('reminders.notSaved')
            : tReminders(
                status === 'saved'
                  ? 'reminders.saved'
                  : status === 'switchedOff'
                    ? 'reminders.switchedOff'
                    : 'reminders.stale',
              )}
      </p>
      {discard}
    </div>
  );
}
