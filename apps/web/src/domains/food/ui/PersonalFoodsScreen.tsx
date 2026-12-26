// SCR-072 Personal foods (Task 141, PT-202; PF-004, F-099; UI-148): the list of the client's own foods and the form that
// creates one (name, the basis 100 g or 100 mL, the energy and its unit, optional protein, fat and carbohydrate). The
// basis and the unit are never preselected (D-301, D-302) and Save stays blocked until the basis is chosen. A refused
// value shows the field error of the model's typed key (QG-15); nothing is clamped. The save holds one operation id: a
// double press does nothing and a retry after an unconfirmed answer resends the same id and payload, so the food is
// written once (ADR-010). Recipes are the drawing's second tab (RecipeListScreen). Out: editing a food, deleting. A chosen amount of a food
// is logged from its row (Task 145). All text through t() (QG-07).
import { useEffect, useRef, useState, type ReactElement, type ReactNode } from 'react';
import { t, type MessageKey } from '@reps/i18n';
import { pendingKey, runWithPending, type CommandError } from '@reps/backend';
import {
  validatePersonalFood,
  type EnergyUnit,
  type PersonalFoodBasis,
  type PersonalFoodDraft,
  type PersonalFoodField,
  type PersonalFoodValues,
} from '@reps/domain-food/model';
import type {
  FoodPersonalFoods,
  FoodServings,
  PersonalFood,
  PersonalFoodError,
  PersonalFoodInput,
  Serving,
} from '@reps/domain-food';
import {
  Button,
  ChoiceGroup,
  EmptyState,
  focusFirstInvalid,
  LoadingState,
  NumberField,
  readFailureText,
  TextField,
  uniqueNames,
  useDiscardGuard,
} from '../../../ui-kit/index.ts';
import { LogAmount, LogServing, type LogSource } from './LogAmount.tsx';
import { ServingControls } from './ServingControls.tsx';
import { BASIS_KEY, baseCommandMessage, energyText, UNIT_KEY, type FoodContext } from './shared.ts';
import './food.css';

export interface PersonalFoodsScreenProps extends FoodContext {
  personalFoods: FoodPersonalFoods;
  /** The serving controls of each food (F-030, Task 194); absent while F-030 is off. */
  servings?: FoodServings;
  /** The foods and recipes tabs under the heading (UI-192). */
  tabs?: ReactNode;
}

const BASES: ReadonlyArray<PersonalFoodBasis> = ['per_100_g', 'per_100_ml'];
const UNITS: ReadonlyArray<EnergyUnit> = ['kcal', 'kJ'];
/** Foods drawn at first and added by each "show more". */
export const PERSONAL_FOODS_PAGE = 30;

const EMPTY_DRAFT: PersonalFoodDraft = {
  name: '',
  basis: null,
  energyUnit: null,
  energyValue: '',
  proteinPerBasis: '',
  fatPerBasis: '',
  carbohydratePerBasis: '',
};

function failMessage(error: CommandError<PersonalFoodError>): MessageKey {
  const base = baseCommandMessage(error);
  if (base) return base;
  switch (error.kind) {
    case 'invalid':
      return 'food.personal.invalid';
    default:
      return 'error.generic';
  }
}

type Foods =
  { kind: 'loading' } | { kind: 'ready'; foods: PersonalFood[] } | { kind: 'error'; error: { readonly kind: string } };

const logSource = (food: PersonalFood): LogSource => ({
  personalFoodId: food.id,
  foodName: food.name,
  basis: food.basis,
  energyUnit: food.energyUnit,
  labelEnergyValue: food.energyValue,
  macros: {
    ...(food.proteinPerBasis ? { proteinPerBasis: food.proteinPerBasis } : {}),
    ...(food.fatPerBasis ? { fatPerBasis: food.fatPerBasis } : {}),
    ...(food.carbohydratePerBasis ? { carbohydratePerBasis: food.carbohydratePerBasis } : {}),
  },
});

export function PersonalFoodsScreen(props: PersonalFoodsScreenProps): ReactElement {
  const { personalFoods, servings, accountId, zone, online } = props;
  // Null until read once: a read that has not answered, or failed, is not "no servings" (QG-15).
  const [servingRows, setServingRows] = useState<Serving[] | null>(null);
  const [servingError, setServingError] = useState<{ readonly kind: string } | null>(null);
  const [servingAttempt, setServingAttempt] = useState(0);
  const [foods, setFoods] = useState<Foods>({ kind: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [limit, setLimit] = useState(PERSONAL_FOODS_PAGE);
  const [draft, setDraft] = useState<PersonalFoodDraft>(EMPTY_DRAFT);
  const [errors, setErrors] = useState<Partial<Record<PersonalFoodField, MessageKey>>>({});
  const [message, setMessage] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [unconfirmed, setUnconfirmed] = useState(false);
  const inFlight = useRef(false);
  const formRef = useRef<HTMLFormElement>(null);
  // A refused submit puts focus on the first field marked invalid.
  useEffect(() => focusFirstInvalid(formRef.current), [errors]);
  const held = useRef<PersonalFoodInput | null>(null);
  const discard = useDiscardGuard(
    (Object.keys(EMPTY_DRAFT) as Array<keyof PersonalFoodDraft>).some((key) => draft[key] !== EMPTY_DRAFT[key]),
  );

  useEffect(() => {
    document.title = `${t('food.personal.title')} · ${t('shell.wordmark')}`;
  }, []);

  useEffect(() => {
    let live = true;
    void personalFoods.listPersonalFoods({ accountId }).then((result) => {
      if (live) setFoods(result.ok ? { kind: 'ready', foods: result.value } : { kind: 'error', error: result.error });
    });
    return () => {
      live = false;
    };
  }, [personalFoods, accountId, attempt]);

  useEffect(() => {
    if (!__FEATURE_F_030__ || !servings) return;
    let live = true;
    void servings.listServings({ accountId }).then((result) => {
      if (!live) return;
      setServingError(result.ok ? null : result.error);
      if (result.ok) setServingRows(result.value);
    });
    return () => {
      live = false;
    };
  }, [servings, accountId, servingAttempt]);

  const update = (next: Partial<PersonalFoodDraft>): void => {
    if (unconfirmed) return; // the values stay as sent until the answer is known
    setMessage(null);
    setDraft((d) => ({ ...d, ...next }));
  };

  const send = async (input: PersonalFoodInput): Promise<void> => {
    if (inFlight.current) return; // a double press never sends a second command
    inFlight.current = true;
    setBusy(true);
    setMessage(null);
    const done = await runWithPending(pendingKey(accountId, 'food_save_personal_food', 'new'), input, (operationId) =>
      personalFoods.savePersonalFood(input, { operationId, accountId }),
    );
    inFlight.current = false;
    setBusy(false);
    if (!done.ok) {
      if (done.error.kind === 'unconfirmed') {
        setUnconfirmed(true); // Retry resends the same id and payload
        return setMessage({ tone: 'error', text: t('food.form.unconfirmed') });
      }
      // A retry refused offline sent nothing: the first send is still unanswered, so its input stays held.
      if (done.error.kind !== 'offline' || !unconfirmed) {
        held.current = null;
        setUnconfirmed(false);
      }
      return setMessage({ tone: 'error', text: t(failMessage(done.error)) });
    }
    held.current = null;
    setUnconfirmed(false);
    setDraft(EMPTY_DRAFT);
    setErrors({});
    setMessage({ tone: 'ok', text: t('food.personal.saved') });
    setAttempt((n) => n + 1);
  };

  const submit = (): void => {
    if (unconfirmed && held.current) return void send(held.current);
    const checked = validatePersonalFood(draft);
    if (!checked.ok) {
      setErrors(Object.fromEntries(checked.error.map((p) => [p.field, p.messageKey])));
      return setMessage({ tone: 'error', text: t('food.personal.invalid') });
    }
    setErrors({});
    if (!online) return setMessage({ tone: 'error', text: t('error.offlineWrite') });
    held.current = payloadOf(checked.value, zone);
    void send(held.current);
  };

  const error = (field: PersonalFoodField): string | undefined => {
    const key = errors[field];
    return key ? t(key) : undefined;
  };

  const foodNames = foods.kind === 'ready' ? uniqueNames(foods.foods.map((food) => food.name)) : [];

  return (
    <div className="screen food">
      <h1 tabIndex={-1} className="screen__title">
        {t('food.personal.title')}
      </h1>
      {props.tabs}
      <section aria-label={t('food.personal.listLabel')}>
        {foods.kind === 'loading' ? <LoadingState rows={2} /> : null}
        {foods.kind === 'error' ? (
          <div>
            <p role="alert">{readFailureText(foods.error)}</p>
            <Button
              variant="secondary"
              onPress={() => {
                setFoods({ kind: 'loading' });
                setAttempt((n) => n + 1);
              }}
            >
              {t('action.retry')}
            </Button>
          </div>
        ) : null}
        {servingError ? (
          <div>
            <p role="alert">{readFailureText(servingError)}</p>
            <Button
              variant="secondary"
              onPress={() => {
                setServingError(null);
                setServingAttempt((n) => n + 1);
              }}
            >
              {t('action.retry')}
            </Button>
          </div>
        ) : null}
        {foods.kind === 'ready' && foods.foods.length === 0 ? <EmptyState text={t('food.personal.empty')} /> : null}
        {foods.kind === 'ready' && foods.foods.length > 0 ? (
          <ul className="food__list">
            {foods.foods.slice(0, limit).map((food, index) => (
              <li key={food.id} className="food__entry">
                <span className="food__entry-text">{food.name}</span>
                <span className="food__meta">
                  {t('food.personal.rowMeta', {
                    energy: energyText(food.energyValue, food.energyUnit),
                    basis: t(BASIS_KEY[food.basis]),
                  })}
                </span>
                <LogAmount sourceId={food.id} ctx={props} source={logSource(food)} />
                {__FEATURE_F_030__ && servings ? (
                  <ServingControls
                    food={food}
                    name={foodNames[index] ?? food.name}
                    servings={servings}
                    list={servingRows?.filter((row) => row.foodId === food.id) ?? null}
                    accountId={accountId}
                    online={online}
                    onSaved={() => setServingAttempt((n) => n + 1)}
                    renderLog={(serving) => <LogServing source={logSource(food)} serving={serving} ctx={props} />}
                  />
                ) : null}
              </li>
            ))}
          </ul>
        ) : null}
        {foods.kind === 'ready' && foods.foods.length > limit ? (
          <Button variant="secondary" onPress={() => setLimit((n) => n + PERSONAL_FOODS_PAGE)}>
            {t('food.personal.more')}
          </Button>
        ) : null}
      </section>
      <section aria-labelledby="personal-food-new">
        <h2 id="personal-food-new">{t('food.personal.formTitle')}</h2>
        <form
          ref={formRef}
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            submit();
          }}
        >
          <fieldset disabled={unconfirmed} style={{ border: 0, margin: 0, padding: 0, minWidth: 0 }}>
            <TextField
              id="personal-food-name"
              label={t('food.personal.name')}
              value={draft.name}
              onChange={(name) => update({ name })}
              {...withError(error('name'))}
            />
            <ChoiceGroup
              legend={t('food.personal.basis')}
              value={draft.basis}
              options={BASES.map((b) => ({ value: b, label: t(BASIS_KEY[b]) }))}
              onChange={(basis) => update({ basis })}
              {...withError(error('basis'))}
            />
            <div className="food__row">
              <NumberField
                id="personal-food-energy"
                label={t('food.personal.energyValue')}
                value={draft.energyValue}
                onChange={(energyValue) => update({ energyValue })}
                {...withError(error('energyValue'))}
              />
              <ChoiceGroup
                legend={t('food.personal.energyUnit')}
                value={draft.energyUnit}
                options={UNITS.map((u) => ({ value: u, label: t(UNIT_KEY[u]) }))}
                onChange={(energyUnit) => update({ energyUnit })}
                {...withError(error('energyUnit'))}
              />
            </div>
            <NumberField
              id="personal-food-protein"
              label={t('food.personal.protein')}
              value={draft.proteinPerBasis}
              onChange={(proteinPerBasis) => update({ proteinPerBasis })}
              {...withError(error('proteinPerBasis'))}
            />
            <NumberField
              id="personal-food-fat"
              label={t('food.personal.fat')}
              value={draft.fatPerBasis}
              onChange={(fatPerBasis) => update({ fatPerBasis })}
              {...withError(error('fatPerBasis'))}
            />
            <NumberField
              id="personal-food-carbohydrate"
              label={t('food.personal.carbohydrate')}
              value={draft.carbohydratePerBasis}
              onChange={(carbohydratePerBasis) => update({ carbohydratePerBasis })}
              {...withError(error('carbohydratePerBasis'))}
            />
          </fieldset>
          <p role="status">{message?.tone === 'ok' ? message.text : ''}</p>
          {message?.tone === 'error' ? (
            <p role="alert" className="field__error">
              {message.text}
            </p>
          ) : null}
          <Button
            variant="primary"
            type="submit"
            busy={busy}
            {...(draft.basis === null ? { blockedReason: t('food.personal.basisNeeded') } : {})}
          >
            {unconfirmed ? t('action.retry') : t('food.personal.save')}
          </Button>
        </form>
      </section>
      {discard}
    </div>
  );
}

const withError = (error: string | undefined): { error?: string } => (error === undefined ? {} : { error });

/** The command payload of a checked draft: the checked values and the zone the server dates the food in. */
const payloadOf = (values: PersonalFoodValues, zone: FoodContext['zone']): PersonalFoodInput => ({
  ...values,
  entryZone: zone,
});
