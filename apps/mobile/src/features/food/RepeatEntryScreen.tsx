// Repeat an entry to other days (Task 80, PT-005; BR-049, BR-014, C-FO-34; native counterpart of the web's repeat dialog).
// The person types 1 to 7 destination dates (any dates, not the source's own day), sees every chosen date and how many
// entries will be created, and saves only on Confirm; nothing is stored before it. The eighth date is blocked, never cut
// (QG-15). Confirm sends one command with one operation id: an unconfirmed answer locks the list and Retry resends the same
// id and dates (BR-019); offline sends nothing and keeps the dates. Each date is picked in the native date picker
// (DateField, Question 763); Adaugă checks it with addRepeatDate, as before.
import { t, formatCivilDate, type MessageKey } from '@reps/i18n';
import {
  addRepeatDate,
  foodData,
  REPEAT_MAX_DATES,
  type FoodEntry,
  type RepeatDateProblem,
  type RepeatError,
} from '@reps/domain-food';
import type { Uuid } from '@reps/shared/ids';
import { parseCivilDate, type CivilDate } from '@reps/shared/time';
import { AppText, Button, ListRow, Screen, StatusBanner } from '@reps/ui-native';
import { useEffect, useRef, useState } from 'react';
import { pendingKey, runWithPending, type CommandError } from '../../platform/journal.ts';
import { DateField } from '../DateField.tsx';
import { useJournalContext } from '../journal-context.ts';
import { foodRoutes } from '../routes.ts';
import { commandMessage, entryName } from './shared.ts';
import { MissingEntry } from './EntryDetailScreen.tsx';

const PROBLEM_KEY: Record<RepeatDateProblem, MessageKey> = {
  source_day: 'food.repeat.sameDay',
  duplicate: 'food.repeat.duplicate',
  too_many: 'food.repeat.limit',
};

function repeatMessage(error: CommandError<RepeatError>): MessageKey {
  if (error.kind === 'invalid' && error.field === 'dates') {
    if (error.code === 'too_many') return 'food.repeat.limit';
    if (error.code === 'duplicate') return 'food.repeat.duplicate';
    return 'food.repeat.none';
  }
  return commandMessage(error as Exclude<CommandError<RepeatError>, { field: 'dates' }>);
}

type Load = { kind: 'loading' } | { kind: 'ready'; entry: FoodEntry } | { kind: 'missing' };
type Sent = { key: string; input: { sourceId: Uuid; dates: CivilDate[] } };

export function RepeatEntryScreen({ entryId }: { entryId: Uuid }) {
  const { accountId, online, today } = useJournalContext();
  const [stored, setStored] = useState<{ key: string; load: Load }>({ key: '', load: { kind: 'loading' } });
  const [dates, setDates] = useState<CivilDate[]>([]);
  const [picked, setPicked] = useState('');
  const [problem, setProblem] = useState<MessageKey | null>(null);
  const [message, setMessage] = useState<MessageKey | null>(null);
  const [state, setState] = useState<'idle' | 'saving' | 'unconfirmed'>('idle');
  const [created, setCreated] = useState<number | null>(null);
  // The command being sent: kept until a definitive answer so a retry resends the same dates (one id per intent).
  const sent = useRef<Sent | null>(null);
  const live = useRef(true);
  const viewKey = `${accountId ?? ''}:${entryId}`;
  const load: Load = stored.key === viewKey ? stored.load : { kind: 'loading' };

  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
    };
  }, []);
  useEffect(() => {
    if (accountId === null) return;
    let current = true;
    const key = `${accountId}:${entryId}`;
    void foodData.getFoodEntry({ entryId, accountId }).then((found) => {
      if (!current) return;
      setStored({ key, load: found.ok ? { kind: 'ready', entry: found.value } : { kind: 'missing' } });
    });
    return () => {
      current = false;
    };
  }, [accountId, entryId]);

  if (accountId === null) return null;
  if (load.kind === 'missing') return <MissingEntry />;
  const entry = load.kind === 'ready' ? load.entry : null;
  const locked = state !== 'idle';
  const full = dates.length >= REPEAT_MAX_DATES;

  const add = () => {
    if (!entry) return;
    setMessage(null);
    const date = parseCivilDate(picked);
    if (!date.ok) return setProblem('food.repeat.pickDate');
    const next = addRepeatDate(dates, entry.journalDate, date.value);
    if (!next.ok) return setProblem(PROBLEM_KEY[next.error]);
    setDates(next.value);
    setPicked('');
    setProblem(null);
  };

  const attempt = async () => {
    const op = sent.current;
    if (!op) return;
    setState('saving');
    let result;
    try {
      result = await runWithPending(op.key, op.input, (operationId) =>
        foodData.repeatFoodEntry(op.input, { operationId, accountId }),
      );
    } catch (error) {
      if (live.current) setState('idle');
      throw error;
    }
    if (!live.current) return;
    if (result.ok) {
      sent.current = null;
      setDates([]);
      setState('idle');
      return setCreated(result.value.length);
    }
    if (result.error.kind === 'unconfirmed') {
      setState('unconfirmed');
      return setMessage('food.form.unconfirmed');
    }
    if (result.error.kind !== 'unauthenticated') sent.current = null;
    setState('idle');
    setMessage(repeatMessage(result.error));
  };

  const confirm = () => {
    if (!entry || dates.length === 0 || state === 'saving') return;
    setMessage(null);
    if (!online) return setMessage('error.offlineWrite');
    // A new press sends the dates shown now; runWithPending mints a new id when they changed.
    sent.current = {
      key: pendingKey(accountId, 'food_repeat_entry', entry.id),
      input: { sourceId: entry.id, dates },
    };
    void attempt();
  };

  const count =
    dates.length === 1 ? t('food.repeat.countOne') : t('food.repeat.countMany', { n: String(dates.length) });
  return (
    <Screen scroll>
      <Button variant="secondary" label={t('action.back')} onPress={foodRoutes.back} />
      <AppText accessibilityRole="header" variant="title">
        {t('food.repeat.title')}
      </AppText>
      {entry ? (
        <AppText color="muted">{entryName(entry)}</AppText>
      ) : (
        <AppText color="muted">{t('state.loading')}</AppText>
      )}
      <AppText>{t('food.repeat.intro', { max: String(REPEAT_MAX_DATES) })}</AppText>
      <DateField
        label={t('food.repeat.date')}
        initial={today}
        value={picked}
        disabled={full || locked}
        onChange={(value) => {
          setPicked(value);
          setProblem(null);
        }}
        {...(full ? { errorText: t('food.repeat.limit') } : problem ? { errorText: t(problem) } : {})}
      />
      <Button variant="secondary" label={t('food.repeat.add')} disabled={full || locked || !entry} onPress={add} />
      <AppText accessibilityRole="header" color="muted">
        {t('food.repeat.chosen')}
      </AppText>
      {dates.length === 0 ? <AppText color="muted">{t('food.repeat.none')}</AppText> : null}
      {dates.map((date) => (
        <ListRow
          key={date}
          title={formatCivilDate(date, 'short')}
          trailing={
            locked ? null : (
              <Button
                variant="secondary"
                label={t('food.repeat.remove', { date: formatCivilDate(date, 'short') })}
                onPress={() => setDates((all) => all.filter((d) => d !== date))}
              />
            )
          }
        />
      ))}
      {dates.length > 0 ? <AppText accessibilityLiveRegion="polite">{count}</AppText> : null}
      {created !== null ? (
        <StatusBanner
          message={created === 1 ? t('food.repeat.savedOne') : t('food.repeat.savedMany', { n: String(created) })}
        />
      ) : null}
      {message ? <StatusBanner tone="error" message={t(message)} /> : null}
      {state === 'saving' ? <StatusBanner message={t('state.saving')} /> : null}
      {state === 'unconfirmed' ? (
        <Button label={t('action.retry')} onPress={() => void attempt()} />
      ) : (
        <Button
          label={t('food.repeat.confirm')}
          disabled={dates.length === 0 || state === 'saving'}
          onPress={confirm}
        />
      )}
      {created !== null ? (
        <Button variant="secondary" label={t('food.day.title')} onPress={() => foodRoutes.day(today)} />
      ) : null}
    </Screen>
  );
}
