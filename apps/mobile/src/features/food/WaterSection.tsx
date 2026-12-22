// The native water section of the food day (F-091; web: WaterSection): the day's total in millilitres, the quick amounts and
// a typed whole number, delete with Undo until leaving. Owner-only; no goal, no advice. The save is confirmed before the
// total changes. One operation id per amount and date, kept until a definitive answer (platform/journal).
import { t, type MessageKey } from '@reps/i18n';
import {
  foodData,
  validateWaterAmount,
  WATER_QUICK_ML,
  type WaterDay,
  type WaterEntry,
  type WaterError,
} from '@reps/domain-food';
import type { AccountId } from '@reps/shared/ids';
import type { CivilDate } from '@reps/shared/time';
import { AppText, Button, ListRow, StatusBanner, TextField, useTheme } from '@reps/ui-native';
import { useCallback, useEffect, useState } from 'react';
import { Alert, View } from 'react-native';
import { pendingKey, runWithPending, type CommandError } from '../../platform/journal.ts';
import { useJournalContext } from '../journal-context.ts';
import { readFailureText } from '../read-failure.ts';
import { mlText } from './shared.ts';

function waterMessage(error: CommandError<WaterError>): MessageKey {
  switch (error.kind) {
    case 'offline':
      return 'error.offlineWrite';
    case 'unconfirmed':
      return 'food.form.unconfirmed';
    case 'unauthenticated':
      return 'auth.expired';
    case 'stale_revision':
      return 'conflict.title';
    case 'invalid':
      return error.field === 'amountMl' ? 'food.water.invalid' : 'error.generic';
    case 'consent_required':
      return 'consent.required';
    default:
      return 'error.generic';
  }
}

export function WaterSection({
  date,
  accountId,
  onChanged,
}: {
  date: CivilDate;
  accountId: AccountId;
  /** Tells the day that the water total changed (the target progress reads it). */
  onChanged: () => void;
}) {
  const theme = useTheme();
  const { zone, online } = useJournalContext();
  // The result is stored with the date and account it belongs to; another key reads as loading.
  const [stored, setStored] = useState<{
    key: string;
    day: WaterDay | null;
    error?: { readonly kind: string };
  } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [amount, setAmount] = useState('');
  const [message, setMessage] = useState<MessageKey | null>(null);
  const [undo, setUndo] = useState<WaterEntry | null>(null);
  const key = `${accountId}:${date}`;
  const day = stored?.key === key ? stored.day : null;
  const failed = stored?.key === key && stored.day === null ? stored : null;
  const reload = useCallback(() => {
    setAttempt((n) => n + 1);
    onChanged();
  }, [onChanged]);

  useEffect(() => {
    let live = true;
    void foodData.getWaterDay({ date, accountId }).then((result) => {
      if (live) setStored(result.ok ? { key, day: result.value } : { key, day: null, error: result.error });
    });
    return () => {
      live = false;
    };
  }, [key, date, accountId, attempt]);

  const save = async (ml: number) => {
    setMessage(null);
    if (!online) return setMessage('error.offlineWrite');
    const input = { journalDate: date, amountMl: ml, entryZone: zone };
    const saved = await runWithPending(
      pendingKey(accountId, 'food_save_water', date, String(ml)),
      input,
      (operationId) => foodData.saveWaterEntry(input, { operationId, accountId }),
    );
    if (!saved.ok) return setMessage(waterMessage(saved.error));
    setAmount('');
    reload();
  };

  const submitTyped = () => {
    const parsed = validateWaterAmount(amount);
    if (!parsed.ok) return setMessage('food.water.invalid');
    void save(parsed.value);
  };

  const restore = async (deleted: WaterEntry) => {
    const input = { entryId: deleted.id, baseRevision: deleted.revision, deleted: false };
    const restored = await runWithPending(
      pendingKey(accountId, 'food_set_water_deleted', deleted.id, 'undo'),
      input,
      (operationId) => foodData.deleteWaterEntry(input, { operationId, accountId }),
    );
    setUndo(null);
    if (!restored.ok) setMessage(waterMessage(restored.error));
    reload();
  };

  const remove = async (entry: WaterEntry) => {
    const input = { entryId: entry.id, baseRevision: entry.revision, deleted: true };
    const deleted = await runWithPending(
      pendingKey(accountId, 'food_set_water_deleted', entry.id, 'delete'),
      input,
      (operationId) => foodData.deleteWaterEntry(input, { operationId, accountId }),
    );
    if (!deleted.ok) return setMessage(waterMessage(deleted.error));
    setUndo(deleted.value);
    reload();
  };

  const confirmDelete = (entry: WaterEntry) => {
    setMessage(null);
    if (!online) return setMessage('error.offlineWrite');
    Alert.alert(t('food.water.menu', { ml: mlText(entry.amountMl) }), undefined, [
      { text: t('action.cancel'), style: 'cancel' },
      { text: t('action.delete'), style: 'destructive', onPress: () => void remove(entry) },
    ]);
  };

  return (
    <View style={{ gap: theme.spacing.space2 }}>
      <AppText accessibilityRole="header" color="muted">
        {t('food.water.title')}
      </AppText>
      {failed ? (
        <>
          <StatusBanner tone="error" message={readFailureText(failed.error)} />
          <Button variant="secondary" label={t('action.retry')} onPress={reload} />
        </>
      ) : null}
      {day && day.entries.length > 0 ? <AppText>{t('food.water.total', { ml: mlText(day.totalMl) })}</AppText> : null}
      {WATER_QUICK_ML.map((ml) => (
        <Button
          key={ml}
          variant="secondary"
          label={t('food.water.quick', { ml: String(ml) })}
          onPress={() => void save(ml)}
        />
      ))}
      <TextField label={t('food.water.amount')} value={amount} keyboardType="number-pad" onChangeText={setAmount} />
      <Button variant="secondary" label={t('food.water.add')} onPress={submitTyped} />
      {message ? <StatusBanner tone="error" message={t(message)} /> : null}
      {undo ? (
        <ListRow
          title={t('food.water.deleted')}
          trailing={<Button variant="secondary" label={t('action.undoDelete')} onPress={() => void restore(undo)} />}
        />
      ) : null}
      {day && day.entries.length === 0 ? <AppText color="muted">{t('food.water.empty')}</AppText> : null}
      {day?.entries.map((entry) => (
        <ListRow
          key={entry.id}
          title={t('food.water.row', { ml: mlText(entry.amountMl) })}
          trailing={<Button variant="secondary" label={t('action.delete')} onPress={() => confirmDelete(entry)} />}
        />
      ))}
    </View>
  );
}
