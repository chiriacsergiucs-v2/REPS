// The native fasting section of the food day (F-092; web: FastingSection): start and end a fast, the elapsed time of the open
// fast, the duration of finished fasts in hours and minutes, and a correction of the start or end. Durations only: no
// target, protocol or advice. Owner-only. The elapsed time is computed on the device from the stored start. The correction
// picks the date and time in the native date and time picker (DateField, Question 763) as YYYY-MM-DDTHH:MM in the journal's
// zone; an unreadable value still shows the invalid-time message.
import { LOCALE, t, type MessageKey } from '@reps/i18n';
import { fastDuration, foodData, type Fast } from '@reps/domain-food';
import type { AccountId } from '@reps/shared/ids';
import { instantsAt, wallClock, type CivilDate, type IanaZone, type Instant } from '@reps/shared/time';
import { AppText, Button, IconButton, List, ListRow, StatusBanner, useFormFocus, useTheme } from '@reps/ui-native';
import { useEffect, useRef, useState, type ComponentRef, type Ref } from 'react';
import { AccessibilityInfo, View, type Text } from 'react-native';
import { pendingKey, runWithPending } from '../../platform/journal.ts';
import { DateField } from '../DateField.tsx';
import { useJournalContext } from '../journal-context.ts';
import { confirmDiscard } from '../confirm-discard.ts';
import { SectionCard } from '../ui.tsx';
import { RetryBlock } from '../RetryBlock.tsx';
import { useLoad } from '../useLoad.ts';
import { useConfirmLeave } from '../use-confirm-leave.ts';
import { fastMessage } from '@reps/app-core/food';

const HISTORY = 5;

/** "Durată: 16 h 5 min"; nothing when the end is before the start (the error stays a value, never a clamp). */
function durationText(fast: Fast, now: Instant): string | null {
  const d = fastDuration({ startedAt: fast.startedAt, endedAt: fast.endedAt, now });
  if (!d.ok) return null;
  return t('food.fasting.elapsed', { h: String(Math.floor(d.value.minutes / 60)), m: String(d.value.minutes % 60) });
}

const toLocalInput = (instant: Instant, zone: IanaZone): string => {
  const wall = wallClock(instant, zone);
  return `${wall.date}T${wall.time}`;
};
const fromLocalInput = (value: string, zone: IanaZone): Instant | null => {
  const [date, time] = value.trim().split('T');
  if (!date || !time) return null;
  return instantsAt(date as CivilDate, time.slice(0, 5), zone)[0] ?? null;
};
const whenText = (instant: Instant, zone: IanaZone): string =>
  new Intl.DateTimeFormat(LOCALE, { timeZone: zone, dateStyle: 'short', timeStyle: 'short' }).format(new Date(instant));

function EditForm({
  headingRef,
  ...props
}: {
  fast: Fast;
  zone: IanaZone;
  message: MessageKey | null;
  onSave(startedAt: Instant, endedAt: Instant | null): void;
  onCancel(): void;
  headingRef: Ref<ComponentRef<typeof Text>>;
}) {
  const theme = useTheme();
  const { fast, zone } = props;
  const [start, setStart] = useState(toLocalInput(fast.startedAt, zone));
  const [end, setEnd] = useState(fast.endedAt ? toLocalInput(fast.endedAt, zone) : '');
  const [invalid, setInvalid] = useState(false);
  const dirty =
    start !== toLocalInput(fast.startedAt, zone) || end !== (fast.endedAt ? toLocalInput(fast.endedAt, zone) : '');
  useConfirmLeave(dirty);
  const submit = () => {
    // An untouched field keeps its stored instant: the minute text drops seconds and is ambiguous in the repeated hour.
    const read = (value: string, stored: Instant): Instant | null =>
      value === toLocalInput(stored, zone) ? stored : fromLocalInput(value, zone);
    const startedAt = read(start, fast.startedAt);
    const endedAt = fast.endedAt === null ? null : read(end, fast.endedAt);
    if (!startedAt || (fast.endedAt !== null && !endedAt)) return setInvalid(true);
    setInvalid(false);
    props.onSave(startedAt, endedAt);
  };
  return (
    <View style={{ gap: theme.spacing.space2 }}>
      <AppText ref={headingRef} accessibilityRole="header">
        {t('food.fasting.edit')}
      </AppText>
      <DateField
        mode="datetime"
        label={t('food.fasting.startedAt')}
        initial={toLocalInput(fast.startedAt, zone)}
        value={start}
        onChange={setStart}
      />
      {fast.endedAt !== null ? (
        <DateField
          mode="datetime"
          label={t('food.fasting.endedAt')}
          initial={toLocalInput(fast.endedAt, zone)}
          value={end}
          onChange={setEnd}
        />
      ) : null}
      {invalid || props.message ? (
        <StatusBanner
          tone="error"
          message={invalid ? t('food.fasting.invalidTime') : t(props.message ?? 'error.generic')}
        />
      ) : null}
      <Button variant="secondary" label={t('action.saveChanges')} onPress={submit} />
      <Button
        variant="secondary"
        label={t('action.cancel')}
        onPress={() => (dirty ? confirmDiscard(props.onCancel) : props.onCancel())}
      />
    </View>
  );
}

export function FastingSection({
  accountId,
  embedded = false,
  pull = 0,
}: {
  accountId: AccountId;
  embedded?: boolean;
  /** Grows on each pull to refresh of the screen around it. */
  pull?: number;
}) {
  const { zone, online, now: clock } = useJournalContext();
  // The result is kept with the account it belongs to (no other account's fasts).
  const [load, reload] = useLoad(() => foodData.getFasts(), { key: accountId });
  useEffect(() => {
    if (pull > 0) reload();
  }, [pull, reload]);
  const [now, setNow] = useState<Instant>(clock);
  const [message, setMessage] = useState<MessageKey | null>(null);
  const [editing, setEditing] = useState<Fast | null>(null);
  const { headingRef, openerRef } = useFormFocus(editing?.id ?? null);
  const fasts = load.status === 'ready' ? load.value : null;
  const failed = load.status === 'error' ? load : null;
  // The instant of a start or end held until the answer is definitive: after an unconfirmed answer the retry sends the
  // same payload under the held operation id (a new clock() would change it and the first write may have landed).
  const heldInstant = useRef(new Map<string, Instant>());
  const instantFor = (key: string): Instant => {
    const held = heldInstant.current.get(key);
    if (held !== undefined) return held;
    const fresh = clock();
    heldInstant.current.set(key, fresh);
    return fresh;
  };
  const settle = (key: string, error?: { readonly kind: string }) => {
    if (error?.kind !== 'unconfirmed') heldInstant.current.delete(key);
  };

  // A minute is the display resolution (ADR-013).
  useEffect(() => {
    const timer = setInterval(() => setNow(clock()), 30_000);
    return () => clearInterval(timer);
  }, [clock]);

  const open = fasts?.find((f) => f.endedAt === null) ?? null;
  const finished = (fasts ?? []).filter((f) => f.endedAt !== null).slice(0, HISTORY);

  const guard = (): boolean => {
    setMessage(null);
    if (online) return true;
    setMessage('error.offlineWrite');
    return false;
  };

  const start = async () => {
    if (!guard()) return;
    const held = `start:${accountId}`;
    const input = { startedAt: instantFor(held) };
    const started = await runWithPending(pendingKey(accountId, 'food_start_fast', 'new'), input, (operationId) =>
      foodData.startFast(input, { operationId, accountId }),
    );
    settle(held, started.ok ? undefined : started.error);
    if (!started.ok) setMessage(fastMessage(started.error));
    reload();
    setNow(clock());
  };

  const end = async (fast: Fast) => {
    if (!guard()) return;
    const held = `end:${fast.id}`;
    const input = { fastId: fast.id, endedAt: instantFor(held) };
    const ended = await runWithPending(pendingKey(accountId, 'food_end_fast', fast.id), input, (operationId) =>
      foodData.endFast(input, { operationId, accountId }),
    );
    settle(held, ended.ok ? undefined : ended.error);
    if (!ended.ok) setMessage(fastMessage(ended.error));
    reload();
  };

  const revise = async (fast: Fast, startedAt: Instant, endedAt: Instant | null) => {
    if (!guard()) return;
    const input = { fastId: fast.id, baseRevision: fast.revision, startedAt, endedAt };
    const revised = await runWithPending(pendingKey(accountId, 'food_revise_fast', fast.id), input, (operationId) =>
      foodData.reviseFast(input, { operationId, accountId }),
    );
    if (!revised.ok) {
      setMessage(fastMessage(revised.error));
      // The form holds the old revision: close it, the message stays and the list is read again.
      if (revised.error.kind === 'stale_revision') {
        setEditing(null);
        reload();
      }
      return;
    }
    setEditing(null);
    reload();
  };

  const edit = (fast: Fast) => {
    setEditing(fast);
    // The form opens further down the screen than the press.
    AccessibilityInfo.announceForAccessibility(t('food.fasting.edit'));
  };
  const rowText = (fast: Fast) =>
    t('food.fasting.row', {
      start: whenText(fast.startedAt, zone),
      end: whenText(fast.endedAt as Instant, zone),
      duration: durationText(fast, now) ?? '',
    });

  return (
    <SectionCard title={t('food.fasting.title')} embedded={embedded}>
      {message && editing === null ? <StatusBanner tone="error" message={t(message)} /> : null}
      {failed ? <RetryBlock error={failed.error} onRetry={reload} /> : null}
      {fasts && open ? (
        <>
          <AppText>{t('food.fasting.open', { time: whenText(open.startedAt, zone) })}</AppText>
          <AppText>{durationText(open, now) ?? ''}</AppText>
          <Button variant="secondary" label={t('food.fasting.end')} onPress={() => void end(open)} />
          <Button
            ref={openerRef(open.id)}
            variant="secondary"
            label={t('food.fasting.edit')}
            onPress={() => edit(open)}
          />
        </>
      ) : null}
      {fasts && !open ? (
        <Button variant="secondary" label={t('food.fasting.start')} onPress={() => void start()} />
      ) : null}
      {editing ? (
        <EditForm
          key={editing.id + String(editing.revision)}
          fast={editing}
          zone={zone}
          message={message}
          headingRef={headingRef}
          onSave={(s, e) => void revise(editing, s, e)}
          onCancel={() => {
            setEditing(null);
            setMessage(null);
          }}
        />
      ) : null}
      {fasts && fasts.length === 0 ? <AppText color="muted">{t('food.fasting.empty')}</AppText> : null}
      <List plain>
        {finished.map((fast) => (
          <ListRow
            key={fast.id}
            title={rowText(fast)}
            trailing={
              <IconButton
                icon="pencil"
                ref={openerRef(fast.id)}
                variant="plain"

                label={t('a11y.itemAction', { action: t('food.fasting.edit'), item: rowText(fast) })}
                onPress={() => edit(fast)}
              />
            }
          />
        ))}
      </List>
    </SectionCard>
  );
}
