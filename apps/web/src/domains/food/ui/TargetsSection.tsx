// Targets section of SCR-056 (F-095; screens.md › SCR-056; D-484): list and add nutrient and water targets. Absolute
// units only; the unit follows the nutrient; an optional weekday. Owner-only. The save is confirmed before the list
// changes. No recommendation and no reference value.
import { targetDayText } from '@reps/app-core/food-targets';
import { useCallback, useEffect, useRef, useState, type ReactElement } from 'react';
import { t, type MessageKey } from '@reps/i18n';
import { pendingKey, runWithPending } from '@reps/backend';
import {
  Button,
  ChoiceGroup,
  EmptyState,
  LoadingState,
  NumberField,
  readFailureText,
  ReadError,
  TextField,
  useDiscardGuard,
  useFocusRefusal,
} from '../../../ui-kit/index.ts';
import {
  TARGET_NUTRIENTS,
  validateTargetInput,
  type NutrientTarget,
  type TargetDraft,
  type TargetField,
} from '@reps/domain-food/model';
import { AMOUNT_UNIT_KEY, decimalText, NUTRIENT_LABEL, WEEKDAY_KEY, type FoodContext } from './shared.ts';
import './food.css';
import { targetMessage } from '@reps/app-core/food';

const WEEKDAYS = ['', '1', '2', '3', '4', '5', '6', '7'] as const;

export function TargetsSection(props: FoodContext): ReactElement {
  const { data, accountId, today, online } = props;
  const [targets, setTargets] = useState<NutrientTarget[] | null>(null);
  const [failed, setFailed] = useState<{ error: { readonly kind: string } } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [draft, setDraft] = useState<TargetDraft>({ nutrient: null, amount: '', weekday: '', effectiveFrom: today });
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  const [saved, setSaved] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<TargetField, MessageKey>>>({});
  const [formBox, refused] = useFocusRefusal<HTMLFormElement>();
  const errorOf = (field: TargetField): { error?: string } => {
    const key = errors[field];
    return key ? { error: t(key) } : {};
  };
  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  const discard = useDiscardGuard(draft.amount !== '');

  useEffect(() => {
    let live = true;
    void data.getNutrientTargets({ accountId }).then((result) => {
      if (!live) return;
      if (result.ok) {
        setTargets(result.value);
        setFailed(null);
      } else setFailed({ error: result.error });
    });
    return () => {
      live = false;
    };
  }, [data, accountId, attempt]);

  const update = (next: Partial<TargetDraft>) => {
    setSaved(false);
    setMessage(null);
    setErrors({});
    setDraft((d) => ({ ...d, ...next }));
  };

  const submit = async () => {
    if (inFlight.current) return; // a double tap never sends a second command (Task 774)
    setSaved(false);
    if (!online) {
      setMessage(t('error.offlineWrite'));
      return;
    }
    const checked = validateTargetInput(draft);
    if (!checked.ok) {
      const found: Partial<Record<TargetField, MessageKey>> = {};
      for (const { field } of checked.error)
        found[field] =
          field === 'amount'
            ? 'food.targets.invalid'
            : field === 'effectiveFrom'
              ? 'food.dateNeeded'
              : 'food.choiceNeeded';
      setErrors(found);
      setMessage(null);
      refused();
      return;
    }
    const input = checked.value;
    inFlight.current = true;
    setBusy(true);
    const done = await runWithPending(
      pendingKey(accountId, 'food_save_target', input.nutrient, input.effectiveFrom, input.amount),
      input,
      (operationId) => data.saveNutrientTarget(input, { operationId, accountId }),
    );
    inFlight.current = false;
    setBusy(false);
    if (!done.ok) {
      setMessage(t(targetMessage(done.error)));
      return;
    }
    setDraft((d) => ({ ...d, amount: '' }));
    setSaved(true);
    reload();
  };

  return (
    <section className="food__section" aria-labelledby="food-targets-title">
      <h2 id="food-targets-title" className="food__section-title">
        {t('food.targets.title')}
      </h2>
      {targets === null && !failed ? <LoadingState rows={2} /> : null}
      {failed ? (
        <ReadError
          text={readFailureText(failed.error)}
          onRetry={() => {
            setFailed(null);
            reload();
          }}
        />
      ) : null}
      {targets && targets.length === 0 ? <EmptyState text={t('food.targets.empty')} /> : null}
      {targets && targets.length > 0 ? (
        <ul className="food__list">
          {targets.map((target) => (
            <li key={target.id} className="food__entry">
              <span className="food__entry-text">
                {t('food.targets.row', {
                  nutrient: t(NUTRIENT_LABEL[target.nutrient]),
                  amount: decimalText(target.amount),
                  unit: t(AMOUNT_UNIT_KEY[target.unit]),
                  day: targetDayText(target.weekday),
                })}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
      <details className="food__disclosure">
        <summary>{t('food.targets.open')}</summary>
        <form
          ref={formBox}
          className="food"
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            void submit();
          }}
        >
          <ChoiceGroup
            legend={t('food.targets.nutrient')}
            value={draft.nutrient}
            options={TARGET_NUTRIENTS.map((n) => ({ value: n, label: t(NUTRIENT_LABEL[n]) }))}
            onChange={(nutrient) => update({ nutrient })}
            {...errorOf('nutrient')}
          />
          <NumberField
            id="target-amount"
            label={t('food.targets.amount')}
            value={draft.amount}
            onChange={(amount) => update({ amount })}
            {...errorOf('amount')}
          />
          <ChoiceGroup
            legend={t('food.targets.weekday')}
            value={draft.weekday}
            options={WEEKDAYS.map((w) => ({
              value: w,
              label: w === '' ? t('food.targets.everyDay') : t(WEEKDAY_KEY[Number(w) as 1]),
            }))}
            onChange={(weekday) => update({ weekday })}
            {...errorOf('weekday')}
          />
          <TextField
            label={t('food.goals.from')}
            type="date"
            value={draft.effectiveFrom}
            onChange={(effectiveFrom) => update({ effectiveFrom })}
            {...errorOf('effectiveFrom')}
          />
          {message ? (
            <p role="alert" className="field__error">
              {message}
            </p>
          ) : null}
          <p role="status">{saved ? t('food.targets.saved') : null}</p>
          <Button variant="secondary" type="submit" busy={busy}>
            {t('food.targets.add')}
          </Button>
        </form>
      </details>
      {discard}
    </section>
  );
}
