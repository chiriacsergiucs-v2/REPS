// Weekly budget section of the goals screen (F-107 Flexible weekly calorie budget; web: food/ui/BudgetSection.tsx): the
// energy budget of the current week (Monday to Sunday, D-334), what is left of it and per remaining day. kcal only; kJ
// entries are counted apart and never converted (BR-003). The save is confirmed before the figures change (F-004).
import { formatCivilDate, t } from '@reps/i18n';
import { formatEnergy, foodBudget, remainingBudget, weekStartOf } from '@reps/domain-food';
import { budgetMessage, budgetOver } from '@reps/app-core/plan';
import { parseDecimalRo } from '@reps/shared/decimal';
import type { AccountId } from '@reps/shared/ids';
import { err, ok } from '@reps/shared/result';
import { AppText, Button, Card, StatusBanner, TextField } from '@reps/ui-native';
import { useCallback, useState } from 'react';
import { pendingKey, runWithPending } from '../../platform/journal.ts';
import { useJournalContext } from '../journal-context.ts';
import { RetryBlock } from '../RetryBlock.tsx';
import { strengthRoutes } from '../routes.ts';
import { useLoad } from '../useLoad.ts';
import { useSingleFlight } from '../use-single-flight.ts';
import { LoadingLine } from '../ui.tsx';

export function BudgetSection({ accountId, onDirty }: { accountId: AccountId; onDirty: (dirty: boolean) => void }) {
  const { today, online } = useJournalContext();
  const weekStart = weekStartOf(today);
  const read = useCallback(async () => {
    const progress = await foodBudget.getWeekProgress(weekStart);
    if (!progress.ok) return err(progress.error as { kind: string });
    const remaining = remainingBudget(progress.value, today);
    return remaining.ok ? ok(remaining.value) : err(remaining.error as { kind: string });
  }, [weekStart, today]);
  const [load, reload] = useLoad(read, {
    key: `${accountId}:${weekStart}:${today}`,
    onUnauthenticated: strengthRoutes.signIn,
  });
  const [raw, setRaw] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [busy, once] = useSingleFlight();

  const save = async (): Promise<void> => {
    setSaved(false);
    if (!online) return setMessage(t('error.offlineWrite'));
    const parsed = parseDecimalRo(raw);
    if (!parsed.ok || parsed.value.startsWith('-')) return setMessage(t('food.budget.invalid'));
    const input = { weekStart, energyKcal: parsed.value };
    const done = await runWithPending(
      pendingKey(accountId, 'food_set_weekly_budget', weekStart),
      input,
      (operationId) => foodBudget.setWeeklyBudget(input, { operationId, accountId }),
    );
    if (!done.ok) return setMessage(t(budgetMessage(done.error)));
    setMessage(null);
    setSaved(true);
    onDirty(false);
    reload();
  };

  const r = load.status === 'ready' ? load.value : null;
  const { over, shown } = budgetOver(r);
  return (
    <Card title={t('food.budget.title')}>
      <AppText>{t('food.budget.intro')}</AppText>
      <AppText>{t('food.budget.week', { date: formatCivilDate(weekStart, 'dayMonth') })}</AppText>
      {load.status === 'loading' ? <LoadingLine quiet /> : null}
      {load.status === 'error' ? <RetryBlock text={t('food.budget.loadFailed')} onRetry={reload} /> : null}
      {r?.kind === 'no_budget' ? <AppText color="muted">{t('food.budget.none')}</AppText> : null}
      {r?.kind === 'budget' ? (
        <>
          <AppText variant="title">
            {over
              ? t('food.budget.over', { value: shown })
              : t('food.budget.remaining', { value: formatEnergy(r.remaining) })}
          </AppText>
          {r.perDay !== null ? (
            <AppText>
              {t(r.daysLeft === 1 ? 'food.budget.perDayOne' : 'food.budget.perDay', {
                value: formatEnergy(r.perDay),
                days: String(r.daysLeft),
              })}
            </AppText>
          ) : r.daysLeft === 0 ? (
            <AppText>{t('food.budget.noDaysLeft')}</AppText>
          ) : null}
          {r.kjEntryCount > 0 ? <AppText>{t('food.budget.kj', { count: String(r.kjEntryCount) })}</AppText> : null}
        </>
      ) : null}
      <TextField
        label={t('food.budget.input')}
        value={raw}
        keyboardType="decimal-pad"
        onChangeText={(value) => {
          setSaved(false);
          setMessage(null);
          setRaw(value);
          onDirty(value !== '');
        }}
        {...(message ? { errorText: message } : {})}
      />
      <Button variant="secondary" label={t('food.budget.save')} disabled={busy} onPress={() => once(save)} />
      {saved ? <StatusBanner message={t('food.budget.saved')} /> : null}
    </Card>
  );
}
