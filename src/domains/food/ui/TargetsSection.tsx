// Targets section of SCR-056 (F-095; screens.md › SCR-056; D-484): list and add nutrient and water targets. Absolute
// units only; the unit follows the nutrient; an optional weekday. Owner-only. The save is confirmed before the list
// changes. No recommendation and no reference value.
import { useCallback, useEffect, useState, type ReactElement } from 'react';
import { LOCALE, t, type MessageKey } from '../../../platform/i18n/index.ts';
import { pendingKey, runWithPending, type CommandError } from '../../../platform/commands/index.ts';
import {
  Button,
  ChoiceGroup,
  EmptyState,
  ErrorState,
  ErrorSummary,
  LoadingState,
  NumberField,
  TextField,
} from '../../../ui-kit/index.ts';
import {
  formatAmount,
  TARGET_NUTRIENTS,
  validateTargetInput,
  type NutrientTarget,
  type TargetDraft,
  type TargetError,
} from '../model/index.ts';
import { AMOUNT_UNIT_KEY, NUTRIENT_LABEL, WEEKDAY_KEY, type FoodContext } from './shared.ts';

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

const mlFormat = new Intl.NumberFormat(LOCALE);

export function TargetsSection(props: FoodContext): ReactElement {
  const { data, accountId, today, online } = props;
  const [targets, setTargets] = useState<NutrientTarget[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [draft, setDraft] = useState<TargetDraft>({ nutrient: null, amount: '', weekday: '', effectiveFrom: today });
  const [message, setMessage] = useState<string | null>(null);
  const [invalid, setInvalid] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const reload = useCallback(() => setAttempt((n) => n + 1), []);

  useEffect(() => {
    let live = true;
    void data.getNutrientTargets({ accountId }).then((result) => {
      if (!live) return;
      if (result.ok) {
        setTargets(result.value);
        setFailed(false);
      } else setFailed(true);
    });
    return () => {
      live = false;
    };
  }, [data, accountId, attempt]);

  const update = (next: Partial<TargetDraft>) => {
    setSaved(false);
    setMessage(null);
    setInvalid(null);
    setDraft((d) => ({ ...d, ...next }));
  };

  const submit = async () => {
    setSaved(false);
    setInvalid(null);
    if (!online) {
      setMessage(t('error.offlineWrite'));
      return;
    }
    const checked = validateTargetInput(draft);
    if (!checked.ok) {
      setMessage(null);
      setInvalid(t('food.targets.invalid'));
      return;
    }
    const input = checked.value;
    const done = await runWithPending(
      pendingKey(accountId, 'food_save_target', input.nutrient, input.effectiveFrom, input.amount),
      input,
      (operationId) => data.saveNutrientTarget(input, { operationId, accountId }),
    );
    if (!done.ok) {
      setMessage(t(targetMessage(done.error)));
      return;
    }
    setDraft((d) => ({ ...d, amount: '' }));
    setSaved(true);
    reload();
  };

  return (
    <section className="card food__section" aria-labelledby="food-targets-title">
      <h2 id="food-targets-title" className="food__section-title">
        {t('food.targets.title')}
      </h2>
      {failed ? <ErrorState onRetry={reload} /> : null}
      {!targets && !failed ? <LoadingState rows={2} /> : null}
      {targets && targets.length === 0 ? <EmptyState text={t('food.targets.empty')} /> : null}
      {targets && targets.length > 0 ? (
        <ul className="food__list">
          {targets.map((target) => (
            <li key={target.id} className="food__entry">
              <span className="food__entry-text">
                {t('food.targets.row', {
                  nutrient: t(NUTRIENT_LABEL[target.nutrient]),
                  amount:
                    target.nutrient === 'water' ? mlFormat.format(Number(target.amount)) : formatAmount(target.amount),
                  unit: t(AMOUNT_UNIT_KEY[target.unit]),
                  day: dayText(target.weekday),
                })}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
      <form
        className="food"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
        }}
      >
        <ChoiceGroup
          legend={t('food.targets.nutrient')}
          appearance="radios"
          value={draft.nutrient}
          options={TARGET_NUTRIENTS.map((n) => ({ value: n, label: t(NUTRIENT_LABEL[n]) }))}
          onChange={(nutrient) => update({ nutrient })}
        />
        <NumberField
          id="target-amount"
          label={t('food.targets.amount')}
          value={draft.amount}
          onChange={(amount) => update({ amount })}
        />
        <ChoiceGroup
          legend={t('food.targets.weekday')}
          appearance="radios"
          value={draft.weekday}
          options={WEEKDAYS.map((w) => ({
            value: w,
            label: w === '' ? t('food.targets.everyDay') : t(WEEKDAY_KEY[Number(w) as 1]),
          }))}
          onChange={(weekday) => update({ weekday })}
        />
        <TextField
          label={t('food.goals.from')}
          type="date"
          value={draft.effectiveFrom}
          onChange={(effectiveFrom) => update({ effectiveFrom })}
        />
        <ErrorSummary problems={invalid ? [{ fieldId: 'target-amount', message: invalid }] : []} />
        {message ? <ErrorState text={message} /> : null}
        {saved ? <p role="status">{t('food.targets.saved')}</p> : null}
        <Button variant="primary" onPress={() => void submit()}>
          {t('food.targets.add')}
        </Button>
      </form>
    </section>
  );
}
