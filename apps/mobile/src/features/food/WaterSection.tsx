// The native water section of the food day (F-091; web: WaterSection): the day's total in millilitres, the quick amounts and
// a typed whole number, delete with Undo until leaving. Owner-only; no goal, no advice. The save is confirmed before the
// total changes. One operation id per amount and date, kept until a definitive answer (platform/journal).
import { t, type MessageKey, uniqueNames } from '@reps/i18n';
import { foodData, validateWaterAmount, WATER_QUICK_ML, type WaterEntry, type WaterError } from '@reps/domain-food';
import type { AccountId } from '@reps/shared/ids';
import type { CivilDate } from '@reps/shared/time';
import {
  AppText,
  Button,
  Chip,
  IconButton,
  List,
  ListRow,
  StatusBanner,
  TextButton,
  TextField,
  useTheme,
} from '@reps/ui-native';
import { useCallback, useEffect, useState } from 'react';
import { AccessibilityInfo, Alert, View } from 'react-native';
import { pendingKey, runWithPending, type CommandError } from '../../platform/journal.ts';
import { useJournalContext } from '../journal-context.ts';
import { SectionCard } from '../ui.tsx';
import { mlText } from './shared.ts';
import { useLoad } from '../useLoad.ts';
import { useSingleFlight } from '../use-single-flight.ts';
import { RetryBlock } from '../RetryBlock.tsx';
import { tAuditW4 } from '@reps/i18n/audit-w4';
import { baseCommandMessage } from './forms.ts';

function waterMessage(error: CommandError<WaterError>): MessageKey {
  const shared = baseCommandMessage(error);
  if (shared) return shared;
  switch (error.kind) {
    case 'stale_revision':
      return 'conflict.title';
    case 'invalid':
      return error.field === 'amountMl' ? 'food.water.invalid' : 'error.generic';
    default:
      return 'error.generic';
  }
}

export function WaterSection({
  date,
  accountId,
  onChanged,
  pull = 0,
  embedded = false,
}: {
  date: CivilDate;
  accountId: AccountId;
  /** Tells the day that the water total changed (the target progress reads it). */
  onChanged: () => void;
  embedded?: boolean;
  /** Grows on each pull to refresh of the screen around it. */
  pull?: number;
}) {
  const theme = useTheme();
  const { zone, online } = useJournalContext();
  // The result is kept with the date and account it belongs to; another key reads as loading.
  const [load, refetch] = useLoad(() => foodData.getWaterDay({ date, accountId }), { key: `${accountId}:${date}` });
  useEffect(() => {
    if (pull > 0) refetch();
  }, [pull, refetch]);
  const [amount, setAmount] = useState('');
  const [message, setMessage] = useState<MessageKey | null>(null);
  const [undo, setUndo] = useState<WaterEntry | null>(null);
  const day = load.status === 'ready' ? load.value : null;
  const names = uniqueNames((day?.entries ?? []).map((e) => t('food.water.row', { ml: mlText(e.amountMl) })));
  const failed = load.status === 'error' ? load : null;
  const reload = useCallback(() => {
    refetch();
    onChanged();
  }, [refetch, onChanged]);

  // A second press refused the same way changes no state, so it is spoken here.
  const refuse = (key: MessageKey) => {
    if (message === key) AccessibilityInfo.announceForAccessibility(t(key));
    setMessage(key);
  };

  // One water write at a time: a second tap before the answer would store the amount twice.
  const [busy, once] = useSingleFlight();

  const save = async (ml: number) => {
    if (!online) return refuse('error.offlineWrite');
    setMessage(null);
    const input = { journalDate: date, amountMl: ml, entryZone: zone };
    const saved = await runWithPending(
      pendingKey(accountId, 'food_save_water', date, String(ml)),
      input,
      (operationId) => foodData.saveWaterEntry(input, { operationId, accountId }),
    );
    if (!saved.ok) return setMessage(waterMessage(saved.error));
    setAmount('');
    AccessibilityInfo.announceForAccessibility(
      tAuditW4('a11y.waterAdded', { item: t('food.water.row', { ml: mlText(ml) }) }),
    );
    reload();
  };

  const submitTyped = () => {
    const parsed = validateWaterAmount(amount);
    if (!parsed.ok) return refuse('food.water.invalid');
    once(() => save(parsed.value));
  };

  const restore = async (deleted: WaterEntry) => {
    setMessage(null);
    const input = { entryId: deleted.id, baseRevision: deleted.revision, deleted: false };
    const restored = await runWithPending(
      pendingKey(accountId, 'food_set_water_deleted', deleted.id, 'undo'),
      input,
      (operationId) => foodData.deleteWaterEntry(input, { operationId, accountId }),
    );
    if (restored.ok) setUndo(null);
    else setMessage(waterMessage(restored.error));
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
    setUndo({ ...entry, ...deleted.value });
    AccessibilityInfo.announceForAccessibility(t('food.water.deleted'));
    reload();
  };

  const confirmDelete = (entry: WaterEntry) => {
    if (!online) return refuse('error.offlineWrite');
    setMessage(null);
    Alert.alert(t('food.water.menu', { ml: mlText(entry.amountMl) }), undefined, [
      { text: t('action.cancel'), style: 'cancel' },
      { text: t('action.delete'), style: 'destructive', onPress: () => void remove(entry) },
    ]);
  };

  return (
    <SectionCard title={t('food.water.title')} embedded={embedded}>
      {failed ? <RetryBlock error={failed.error} onRetry={reload} /> : null}
      {day && day.entries.length > 0 ? <AppText>{t('food.water.total', { ml: mlText(day.totalMl) })}</AppText> : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.space2 }}>
        {WATER_QUICK_ML.map((ml) => (
          <Chip
            key={ml}
            text={t('food.water.quick', { ml: String(ml) })}
            disabled={busy}
            onPress={() => once(() => save(ml))}
          />
        ))}
      </View>
      <TextField label={t('food.water.amount')} value={amount} keyboardType="number-pad" onChangeText={setAmount} />
      <Button variant="secondary" label={t('food.water.add')} disabled={busy} onPress={submitTyped} />
      {message ? <StatusBanner tone="error" message={t(message)} /> : null}
      {undo ? (
        <List plain>
          <ListRow
            title={t('food.water.deleted')}
            trailing={
              <TextButton label={t('action.undoDelete')} disabled={busy} onPress={() => once(() => restore(undo))} />
            }
          />
        </List>
      ) : null}
      {day && day.entries.length === 0 ? <AppText color="muted">{t('food.water.empty')}</AppText> : null}
      <List plain>
        {day?.entries.map((entry, index) => (
          <ListRow
            key={entry.id}
            title={t('food.water.row', { ml: mlText(entry.amountMl) })}
            trailing={
              <IconButton
                icon="trash"
                variant="danger"
                label={t('a11y.itemAction', {
                  action: t('action.delete'),
                  item: names[index] ?? '',
                })}
                onPress={() => confirmDelete(entry)}
              />
            }
          />
        ))}
      </List>
    </SectionCard>
  );
}
