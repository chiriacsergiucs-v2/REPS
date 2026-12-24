// The native targets section of the goals screen (F-095; web: TargetsSection; D-484): list and add nutrient and water
// targets. Absolute units only; the unit follows the nutrient; an optional weekday. Owner-only. The save is confirmed before
// the list changes. No recommendation and no reference value. The start date is picked in the native date picker (DateField, Question 763), as
// the goal form's.
import { t, type MessageKey } from '@reps/i18n';
import { tAuditW4 } from '@reps/i18n/audit-w4';
import {
  foodData,
  formatAmount,
  TARGET_NUTRIENTS,
  validateTargetInput,
  type NutrientTarget,
  type TargetDraft,
  type TargetError,
  type TargetField,
} from '@reps/domain-food';
import type { AccountId } from '@reps/shared/ids';
import { AppText, Button, ChoiceGroup, StatusBanner, TextField, useTheme } from '@reps/ui-native';
import { useState } from 'react';
import { View } from 'react-native';
import { pendingKey, runWithPending, type CommandError } from '../../platform/journal.ts';
import { DateField } from '../DateField.tsx';
import { useJournalContext } from '../journal-context.ts';
import { RetryBlock } from '../RetryBlock.tsx';
import { AMOUNT_UNIT_KEY, mlText, NUTRIENT_LABEL, WEEKDAY_KEY } from './shared.ts';
import { useLoad } from '../useLoad.ts';
import { useSingleFlight } from '../use-single-flight.ts';
import { baseCommandMessage } from './forms.ts';

const WEEKDAYS = ['', '1', '2', '3', '4', '5', '6', '7'] as const;

function targetMessage(error: CommandError<TargetError>): MessageKey {
  return baseCommandMessage(error) ?? (error.kind === 'invalid' ? 'food.targets.invalid' : 'error.generic');
}

const dayText = (weekday: NutrientTarget['weekday']): string =>
  weekday === null ? t('food.targets.everyDay') : t(WEEKDAY_KEY[weekday]);

export function TargetsSection({ accountId }: { accountId: AccountId }) {
  const theme = useTheme();
  const { today, online } = useJournalContext();
  const [load, reload] = useLoad(() => foodData.getNutrientTargets({ accountId }), { key: accountId });
  const [draft, setDraft] = useState<TargetDraft>({ nutrient: null, amount: '', weekday: '', effectiveFrom: today });
  const [message, setMessage] = useState<MessageKey | null>(null);
  const [saved, setSaved] = useState(false);
  const [problems, setProblems] = useState<TargetField[]>([]);
  const [busy, once] = useSingleFlight();
  const refused = (field: TargetField, text: string): { errorText?: string } =>
    problems.includes(field) ? { errorText: text } : {};
  const targets = load.status === 'ready' ? load.value : null;
  const failed = load.status === 'error' ? load : null;

  const update = (next: Partial<TargetDraft>) => {
    setSaved(false);
    setMessage(null);
    setProblems([]);
    setDraft((d) => ({ ...d, ...next }));
  };

  const submit = async () => {
    setSaved(false);
    if (!online) return setMessage('error.offlineWrite');
    const checked = validateTargetInput(draft);
    setProblems(checked.ok ? [] : checked.error.map((problem) => problem.field));
    if (!checked.ok) return setMessage('food.targets.invalid');
    const input = checked.value;
    const done = await runWithPending(
      pendingKey(accountId, 'food_save_target', input.nutrient, input.effectiveFrom, input.amount),
      input,
      (operationId) => foodData.saveNutrientTarget(input, { operationId, accountId }),
    );
    if (!done.ok) {
      if (done.error.kind === 'invalid') setProblems([done.error.field as TargetField]);
      return setMessage(targetMessage(done.error));
    }
    setDraft((d) => ({ ...d, amount: '' }));
    setSaved(true);
    reload();
  };

  return (
    <View style={{ gap: theme.spacing.space2 }}>
      <AppText accessibilityRole="header" color="muted">
        {t('food.targets.title')}
      </AppText>
      {failed ? <RetryBlock error={failed.error} onRetry={reload} /> : null}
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
        {...refused('nutrient', tAuditW4('form.choiceNeeded'))}
      />
      <TextField
        label={t('food.targets.amount')}
        value={draft.amount}
        keyboardType="decimal-pad"
        onChangeText={(amount) => update({ amount })}
        {...refused('amount', tAuditW4('form.positive'))}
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
        {...refused('effectiveFrom', tAuditW4('form.dateNeeded'))}
      />
      {message ? <StatusBanner tone="error" message={t(message)} /> : null}
      {saved ? <StatusBanner message={t('food.targets.saved')} /> : null}
      <Button label={t('food.targets.add')} disabled={busy} onPress={() => once(submit)} />
    </View>
  );
}
