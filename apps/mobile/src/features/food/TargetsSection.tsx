// The native targets section of the goals screen (F-095; web: TargetsSection; D-484): list and add nutrient and water
// targets. Absolute units only; the unit follows the nutrient; an optional weekday. Owner-only. The save is confirmed before
// the list changes. No recommendation and no reference value. The start date is picked in the native date picker (DateField, Question 763), as
// the goal form's.
import { t, type MessageKey } from '@reps/i18n';
import {
  foodData,
  formatAmount,
  TARGET_NUTRIENTS,
  validateTargetInput,
  type NutrientTarget,
  type TargetDraft,
  type TargetError,
} from '@reps/domain-food';
import type { AccountId } from '@reps/shared/ids';
import { AppText, Button, ChoiceGroup, StatusBanner, TextField, useTheme } from '@reps/ui-native';
import { readFailureText } from '../read-failure.ts';
import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import { pendingKey, runWithPending, type CommandError } from '../../platform/journal.ts';
import { DateField } from '../DateField.tsx';
import { useJournalContext } from '../journal-context.ts';
import { AMOUNT_UNIT_KEY, mlText, NUTRIENT_LABEL, WEEKDAY_KEY } from './shared.ts';

const WEEKDAYS = ['', '1', '2', '3', '4', '5', '6', '7'] as const;

function targetMessage(error: CommandError<TargetError>): MessageKey {
  switch (error.kind) {
    case 'offline':
      return 'error.offlineWrite';
    case 'unconfirmed':
      return 'food.form.unconfirmed';
    case 'unauthenticated':
      return 'auth.expired';
    case 'invalid':
      return 'food.targets.invalid';
    case 'consent_required':
      return 'consent.required';
    default:
      return 'error.generic';
  }
}

const dayText = (weekday: NutrientTarget['weekday']): string =>
  weekday === null ? t('food.targets.everyDay') : t(WEEKDAY_KEY[weekday]);

export function TargetsSection({ accountId }: { accountId: AccountId }) {
  const theme = useTheme();
  const { today, online } = useJournalContext();
  const [stored, setStored] = useState<{
    key: string;
    targets: NutrientTarget[] | null;
    error?: { readonly kind: string };
  } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [draft, setDraft] = useState<TargetDraft>({ nutrient: null, amount: '', weekday: '', effectiveFrom: today });
  const [message, setMessage] = useState<MessageKey | null>(null);
  const [saved, setSaved] = useState(false);
  const targets = stored?.key === accountId ? stored.targets : null;
  const failed = stored?.key === accountId && stored.targets === null ? stored : null;
  const reload = useCallback(() => setAttempt((n) => n + 1), []);

  useEffect(() => {
    let live = true;
    void foodData.getNutrientTargets({ accountId }).then((result) => {
      if (live)
        setStored(
          result.ok
            ? { key: accountId, targets: result.value }
            : { key: accountId, targets: null, error: result.error },
        );
    });
    return () => {
      live = false;
    };
  }, [accountId, attempt]);

  const update = (next: Partial<TargetDraft>) => {
    setSaved(false);
    setMessage(null);
    setDraft((d) => ({ ...d, ...next }));
  };

  const submit = async () => {
    setSaved(false);
    if (!online) return setMessage('error.offlineWrite');
    const checked = validateTargetInput(draft);
    if (!checked.ok) return setMessage('food.targets.invalid');
    const input = checked.value;
    const done = await runWithPending(
      pendingKey(accountId, 'food_save_target', input.nutrient, input.effectiveFrom, input.amount),
      input,
      (operationId) => foodData.saveNutrientTarget(input, { operationId, accountId }),
    );
    if (!done.ok) return setMessage(targetMessage(done.error));
    setDraft((d) => ({ ...d, amount: '' }));
    setSaved(true);
    reload();
  };

  return (
    <View style={{ gap: theme.spacing.space2 }}>
      <AppText accessibilityRole="header" color="muted">
        {t('food.targets.title')}
      </AppText>
      {failed ? <StatusBanner tone="error" message={readFailureText(failed.error)} /> : null}
      {targets && targets.length === 0 ? <AppText color="muted">{t('food.targets.empty')}</AppText> : null}
      {targets?.map((target) => (
        <AppText key={target.id}>
          {t('food.targets.row', {
            nutrient: t(NUTRIENT_LABEL[target.nutrient]),
            amount: target.nutrient === 'water' ? mlText(Number(target.amount)) : formatAmount(target.amount),
            unit: t(AMOUNT_UNIT_KEY[target.unit]),
            day: dayText(target.weekday),
          })}
        </AppText>
      ))}
      <ChoiceGroup
        legend={t('food.targets.nutrient')}
        value={draft.nutrient}
        options={TARGET_NUTRIENTS.map((n) => ({ value: n, label: t(NUTRIENT_LABEL[n]) }))}
        onChange={(nutrient) => update({ nutrient })}
      />
      <TextField
        label={t('food.targets.amount')}
        value={draft.amount}
        keyboardType="decimal-pad"
        onChangeText={(amount) => update({ amount })}
      />
      <ChoiceGroup
        legend={t('food.targets.weekday')}
        value={draft.weekday}
        options={WEEKDAYS.map((w) => ({
          value: w,
          label: w === '' ? t('food.targets.everyDay') : t(WEEKDAY_KEY[Number(w) as 1]),
        }))}
        onChange={(weekday) => update({ weekday })}
      />
      <DateField
        label={t('food.goals.from')}
        initial={today}
        value={draft.effectiveFrom}
        onChange={(effectiveFrom) => update({ effectiveFrom })}
      />
      {message ? <StatusBanner tone="error" message={t(message)} /> : null}
      {saved ? <StatusBanner message={t('food.targets.saved')} /> : null}
      <Button label={t('food.targets.add')} onPress={() => void submit()} />
    </View>
  );
}
