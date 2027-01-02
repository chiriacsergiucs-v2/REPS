// Weekly budget section of SCR-056 (Task 213, PT-411; F-107 Flexible weekly calorie budget). The person sets the energy
// budget of the current week (Monday to Sunday, D-334) and sees what is left of it and per remaining day. The figures come
// from the database read through `foodBudget` and the model `remainingBudget` (Task 212): the week and "today" are journal
// dates from the screen's calendar date, not a zone conversion (ADR-013). What is left stays in the same week and resets on
// Monday (Question 115). kcal only; kJ entries are counted apart and never converted (BR-003). Owner-only, no trainer
// display. The save is confirmed before the figures change (F-004) and a failure is a typed message, never a clamp
// (QG-15). Texts through t(), numbers in ro-RO.
import { useCallback, useEffect, useState, type ReactElement } from 'react';
import { t } from '@reps/i18n';
import { pendingKey, runWithPending } from '@reps/backend';
import { budgetMessage, budgetOver } from '@reps/app-core/plan';
import { parseDecimalRo } from '@reps/shared/decimal';
import { formatCivilDate } from '@reps/i18n';
import {
  formatEnergy,
  remainingBudget,
  weekStartOf,
  type BudgetRemaining,
  type FoodBudgetData,
} from '@reps/domain-food';
import { Button, EmptyState, NumberField, useDiscardGuard, useFocusRefusal } from '../../../ui-kit/index.ts';
import type { FoodContext } from './shared.ts';
import './food.css';

export interface BudgetSectionProps extends FoodContext {
  budget: FoodBudgetData;
}

type View =
  | { state: 'loading' }
  | { state: 'failed'; error: { readonly kind: string } }
  | { state: 'ready'; remaining: BudgetRemaining };

export function BudgetSection(props: BudgetSectionProps): ReactElement {
  const { budget, accountId, today, online } = props;
  const weekStart = weekStartOf(today);
  const [view, setView] = useState<View>({ state: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [raw, setRaw] = useState('');
  const [storedRaw, setStoredRaw] = useState('');
  const discard = useDiscardGuard(raw !== '' && raw !== storedRaw);
  const [invalid, setInvalid] = useState(false);
  /** An offline or server failure; the typed value is not at fault. */
  const [message, setMessage] = useState<string | null>(null);
  const [box, refused] = useFocusRefusal<HTMLFormElement>();
  const [saved, setSaved] = useState(false);
  const reload = useCallback(() => setAttempt((n) => n + 1), []);

  useEffect(() => {
    let live = true;
    void budget.getWeekProgress(weekStart).then((result) => {
      if (!live) return;
      if (!result.ok) return setView({ state: 'failed', error: result.error });
      const remaining = remainingBudget(result.value, today);
      setView(
        remaining.ok ? { state: 'ready', remaining: remaining.value } : { state: 'failed', error: remaining.error },
      );
    });
    return () => {
      live = false;
    };
  }, [budget, weekStart, today, attempt]);

  const save = async (): Promise<void> => {
    setSaved(false);
    setInvalid(false);
    setMessage(null);
    if (!online) return setMessage(t('error.offlineWrite'));
    const parsed = parseDecimalRo(raw);
    if (!parsed.ok || parsed.value.startsWith('-')) {
      setInvalid(true);
      return refused();
    }
    const input = { weekStart, energyKcal: parsed.value };
    const done = await runWithPending(
      pendingKey(accountId, 'food_set_weekly_budget', weekStart),
      input,
      (operationId) => budget.setWeeklyBudget(input, { operationId, accountId }),
    );
    if (!done.ok) {
      setMessage(t(budgetMessage(done.error)));
      return;
    }
    setSaved(true);
    setStoredRaw(raw);
    reload();
  };

  const r = view.state === 'ready' ? view.remaining : null;
  const { over, shown } = budgetOver(r);
  return (
    <section className="food__section food__budget card" aria-labelledby="food-budget-title">
      <h2 id="food-budget-title" className="food__section-title food__budget-title">
        {t('food.budget.title')}
      </h2>
      <p>{t('food.budget.intro')}</p>
      <p className="food__budget-week">{t('food.budget.week', { date: formatCivilDate(weekStart, 'dayMonth') })}</p>
      {view.state === 'failed' ? (
        <div>
          <p role="status">{t('food.budget.loadFailed')}</p>
          <Button
            variant="secondary"
            onPress={() => {
              setView({ state: 'loading' });
              reload();
            }}
          >
            {t('action.retry')}
          </Button>
        </div>
      ) : null}
      {r?.kind === 'no_budget' ? <EmptyState text={t('food.budget.none')} /> : null}
      {r?.kind === 'budget' ? (
        <div aria-live="polite">
          <p className="food__totals food__budget-figure">
            {over
              ? t('food.budget.over', { value: shown })
              : t('food.budget.remaining', { value: formatEnergy(r.remaining) })}
          </p>
          {r.perDay !== null ? (
            <p className="food__budget-sub">
              {t(r.daysLeft === 1 ? 'food.budget.perDayOne' : 'food.budget.perDay', {
                value: formatEnergy(r.perDay),
                days: String(r.daysLeft),
              })}
            </p>
          ) : r.daysLeft === 0 ? (
            <p>{t('food.budget.noDaysLeft')}</p>
          ) : null}
          {r.kjEntryCount > 0 ? <p>{t('food.budget.kj', { count: String(r.kjEntryCount) })}</p> : null}
        </div>
      ) : null}
      <details className="food__disclosure food__budget-disclosure">
        <summary>{t('food.budget.open')}</summary>
        <form
          ref={box}
          className="food"
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            void save();
          }}
        >
          <NumberField
            id="budget-energy"
            label={t('food.budget.input')}
            value={raw}
            onChange={(value) => {
              setSaved(false);
              setInvalid(false);
              setMessage(null);
              setRaw(value);
            }}
            {...(invalid ? { error: t('food.budget.invalid') } : {})}
          />
          <Button variant="secondary" type="submit">
            {t('food.budget.save')}
          </Button>
          <p {...(message ? { role: 'alert' } : {})} aria-live="assertive" className="field__error">
            {message}
          </p>
          <p role="status">{saved ? t('food.budget.saved') : null}</p>
        </form>
      </details>
      {discard}
    </section>
  );
}
