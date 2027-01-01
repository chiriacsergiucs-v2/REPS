// SCR-072 Personal foods (Task 141, PT-202; PF-004, F-099; UI-148): the list of the client's own foods and the form that
// creates one (name, the basis 100 g or 100 mL, the energy and its unit, optional protein, fat and carbohydrate). The
// basis is never preselected (D-301); the unit starts on kcal (UI audit 2027-01-01) and Save stays blocked until the basis is chosen. A refused
// value shows the field error of the model's typed key (QG-15); nothing is clamped. The save holds one operation id: a
// double press does nothing and a retry after an unconfirmed answer resends the same id and payload, so the food is
// written once (ADR-010). Recipes are the drawing's second tab (RecipeListScreen). A row's Editează loads the food into the form (a whole
// replace with its base revision); Șterge asks first (food_delete_personal_food). A chosen amount of a food is logged
// from its row (Task 145). All text through t() (QG-07).
import { EMPTY_PERSONAL_FOOD, PERSONAL_FOOD_BASES, personalFoodMessage } from '@reps/app-core/food-forms';
import { useEffect, useRef, useState, type ReactElement, type ReactNode } from 'react';
import { t, type MessageKey } from '@reps/i18n';
import { tS4 } from '@reps/i18n/screens-s4';
import { pendingKey, runWithPending } from '@reps/backend';
import {
  validatePersonalFood,
  type PersonalFoodDraft,
  type PersonalFoodField,
  type PersonalFoodValues,
} from '@reps/domain-food/model';
import type { FoodPersonalFoods, FoodServings, PersonalFood, PersonalFoodInput, Serving } from '@reps/domain-food';
import {
  Button,
  ChoiceGroup,
  ConfirmDialog,
  EmptyState,
  focusFirstInvalid,
  HeroImage,
  Icon,
  LoadingState,
  NumberField,
  readFailureText,
  TextField,
  uniqueNames,
  useDiscardGuard,
} from '../../../ui-kit/index.ts';
import { LogAmount, LogServing, personalLogSource } from './LogAmount.tsx';
import { ServingControls } from './ServingControls.tsx';
import { BASIS_KEY, energyText, UNIT_KEY, type FoodContext, UNITS } from './shared.ts';
import './food.css';

export interface PersonalFoodsScreenProps extends FoodContext {
  personalFoods: FoodPersonalFoods;
  /** The serving controls of each food (F-030, Task 194); absent while F-030 is off. */
  servings?: FoodServings;
  /** The foods and recipes tabs under the heading (UI-192). */
  tabs?: ReactNode;
  /** The trainer's foods (SCR-132); absent while F-044 is off. */
  receivedHref?: string;
}

/** The empty form: only the energy unit starts on kcal (UI audit 2027-01-01). */
const EMPTY_FORM: PersonalFoodDraft = { ...EMPTY_PERSONAL_FOOD, energyUnit: 'kcal' };

/** Foods drawn at first and added by each "show more". */
const PERSONAL_FOODS_PAGE = 30;

type Foods =
  { kind: 'loading' } | { kind: 'ready'; foods: PersonalFood[] } | { kind: 'error'; error: { readonly kind: string } };

export function PersonalFoodsScreen(props: PersonalFoodsScreenProps): ReactElement {
  const { personalFoods, servings, accountId, zone, online } = props;
  // Null until read once: a read that has not answered, or failed, is not "no servings" (QG-15).
  const [servingRows, setServingRows] = useState<Serving[] | null>(null);
  const [servingError, setServingError] = useState<{ readonly kind: string } | null>(null);
  const [servingAttempt, setServingAttempt] = useState(0);
  const [foods, setFoods] = useState<Foods>({ kind: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [limit, setLimit] = useState(PERSONAL_FOODS_PAGE);
  const [draft, setDraft] = useState<PersonalFoodDraft>(EMPTY_FORM);
  const [errors, setErrors] = useState<Partial<Record<PersonalFoodField, MessageKey>>>({});
  const [message, setMessage] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [unconfirmed, setUnconfirmed] = useState(false);
  const inFlight = useRef(false);
  // The food the form replaces; null while it creates one.
  const [editing, setEditing] = useState<PersonalFood | null>(null);
  const [removing, setRemoving] = useState<PersonalFood | null>(null);
  const [listMessage, setListMessage] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  // A refused submit puts focus on the first field marked invalid.
  useEffect(() => focusFirstInvalid(formRef.current), [errors]);
  const held = useRef<PersonalFoodInput | null>(null);
  const clean = editing ? draftOf(editing) : EMPTY_FORM;
  const discard = useDiscardGuard(
    (Object.keys({ ...clean, ...draft }) as Array<keyof PersonalFoodDraft>).some((key) => draft[key] !== clean[key]),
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
    const done = await runWithPending(
      pendingKey(accountId, 'food_save_personal_food', input.foodId ?? 'new'),
      input,
      (operationId) => personalFoods.savePersonalFood(input, { operationId, accountId }),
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
      return setMessage({ tone: 'error', text: t(personalFoodMessage(done.error)) });
    }
    held.current = null;
    setUnconfirmed(false);
    setDraft(EMPTY_FORM);
    setEditing(null);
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
    held.current = editing
      ? { ...checked.value, foodId: editing.id, baseRevision: editing.revision }
      : payloadOf(checked.value, zone);
    void send(held.current);
  };

  const startEdit = (food: PersonalFood | null): void => {
    if (unconfirmed) return;
    setEditing(food);
    setDraft(food ? draftOf(food) : EMPTY_FORM);
    setErrors({});
    setMessage(null);
    if (food) formRef.current?.querySelector('input')?.focus();
  };

  const remove = async (food: PersonalFood): Promise<void> => {
    setRemoving(null);
    setListMessage(null);
    if (!online) return setListMessage({ tone: 'error', text: t('error.offlineWrite') });
    const input = { foodId: food.id, baseRevision: food.revision };
    const done = await runWithPending(
      pendingKey(accountId, 'food_delete_personal_food', food.id),
      input,
      (operationId) => personalFoods.deletePersonalFood(input, { operationId, accountId }),
    );
    if (!done.ok) {
      if (done.error.kind === 'unconfirmed') {
        return setListMessage({ tone: 'error', text: t('food.form.unconfirmed') });
      }
      setListMessage({ tone: 'error', text: t(personalFoodMessage(done.error)) });
    } else {
      if (editing?.id === food.id) startEdit(null);
      setListMessage({ tone: 'ok', text: t('food.personal.deleted') });
    }
    setAttempt((n) => n + 1);
  };

  const error = (field: PersonalFoodField): string | undefined => {
    const key = errors[field];
    return key ? t(key) : undefined;
  };

  const foodNames = foods.kind === 'ready' ? uniqueNames(foods.foods.map((food) => food.name)) : [];

  return (
    <div className="screen food">
      <div className="screen-header">
        <div className="screen-header__text">
          <h1 tabIndex={-1} className="screen__title">
            {t('food.personal.title')}
          </h1>
          <p className="b4-subtitle">{t('food.personal.subtitle')}</p>
        </div>
        <HeroImage art="alimente-proprii" variant="thumb" />
      </div>
      <section className="card" aria-labelledby="personal-food-list">
        <div className="card__header">
          <h2 id="personal-food-list" className="card__title">
            {t('food.personal.listLabel')}
          </h2>
          {foods.kind === 'ready' && foods.foods.length > 0 ? (
            <span className="badge">{t('food.personal.count', { count: String(foods.foods.length) })}</span>
          ) : null}
        </div>
        <p role="status">{listMessage?.tone === 'ok' ? listMessage.text : ''}</p>
        {listMessage?.tone === 'error' ? (
          <p role="alert" className="field__error">
            {listMessage.text}
          </p>
        ) : null}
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
              <li key={food.id} className="b4-food">
                {/* The drawn row is the summary; logging an amount and the servings open under it. */}
                <details className="b4-food__details">
                  <summary className="b4-food__summary">
                    <span className="b4-food__name">{food.name}</span>
                    <span className="food__meta">
                      {t('food.personal.rowMeta', {
                        energy: energyText(food.energyValue, food.energyUnit),
                        basis: t(BASIS_KEY[food.basis]),
                      })}
                    </span>
                    <Icon name="chevron-down" />
                  </summary>
                  <div className="b4-food__more">
                    <LogAmount sourceId={food.id} ctx={props} source={personalLogSource(food)} />
                    {__FEATURE_F_030__ && servings ? (
                      <ServingControls
                        food={food}
                        name={foodNames[index] ?? food.name}
                        servings={servings}
                        list={servingRows?.filter((row) => row.foodId === food.id) ?? null}
                        accountId={accountId}
                        online={online}
                        onSaved={() => setServingAttempt((n) => n + 1)}
                        renderLog={(serving) => (
                          <LogServing source={personalLogSource(food)} serving={serving} ctx={props} />
                        )}
                      />
                    ) : null}
                  </div>
                </details>
                <div className="b4-food__actions">
                  <Button
                    variant="text"
                    accessibleName={t('food.personal.editName', { name: foodNames[index] ?? food.name })}
                    onPress={() => startEdit(food)}
                  >
                    {t('food.personal.edit')}
                  </Button>
                  <span className="b4-food__delete">
                    <Button
                      variant="text"
                      accessibleName={t('food.personal.deleteName', { name: foodNames[index] ?? food.name })}
                      onPress={() => setRemoving(food)}
                    >
                      {t('food.personal.delete')}
                    </Button>
                  </span>
                </div>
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
      <section className="card b4-form" aria-labelledby="personal-food-new">
        <h2 id="personal-food-new" className="card__title">
          {editing ? t('food.personal.editTitle') : t('food.personal.formTitle')}
        </h2>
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
              options={PERSONAL_FOOD_BASES.map((b) => ({ value: b, label: t(BASIS_KEY[b]) }))}
              onChange={(basis) => update({ basis })}
              {...withError(error('basis'))}
            />
            <div className="b4-energy">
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
            {__FEATURE_F_028__ ? (
              <TextField
                id="personal-food-code"
                label={t('food.personal.code')}
                value={draft.code ?? ''}
                onChange={(code) => update({ code })}
                inputMode="numeric"
                autoComplete="off"
                {...withError(error('code'))}
              />
            ) : null}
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
          {editing && !unconfirmed ? (
            <Button variant="text" onPress={() => startEdit(null)}>
              {t('food.personal.cancelEdit')}
            </Button>
          ) : null}
        </form>
      </section>
      {props.tabs}
      {props.receivedHref ? (
        <a className="link b4-more" href={props.receivedHref}>
          {tS4('received.link')}
          <Icon name="chevron-right" />
        </a>
      ) : null}
      <ConfirmDialog
        open={removing !== null}
        title={t('food.personal.deleteTitle')}
        body={t('food.personal.deleteBody', { name: removing?.name ?? '' })}
        confirmLabel={t('food.personal.delete')}
        cancelLabel={t('action.cancel')}
        tone="danger"
        onConfirm={() => {
          if (removing) void remove(removing);
        }}
        onCancel={() => setRemoving(null)}
      />
      {discard}
    </div>
  );
}

const withError = (error: string | undefined): { error?: string } => (error === undefined ? {} : { error });

/** A stored food as typed values; the product code stays in the payload even while F-028 hides its field. */
const draftOf = (food: PersonalFood): PersonalFoodDraft => {
  const typed = (value: string | undefined): string => value?.replace('.', ',') ?? '';
  return {
    name: food.name,
    basis: food.basis,
    energyUnit: food.energyUnit,
    energyValue: typed(food.energyValue),
    proteinPerBasis: typed(food.proteinPerBasis),
    fatPerBasis: typed(food.fatPerBasis),
    carbohydratePerBasis: typed(food.carbohydratePerBasis),
    ...(food.code ? { code: food.code } : {}),
  };
};

/** The command payload of a checked draft: the checked values and the zone the server dates the food in. */
const payloadOf = (values: PersonalFoodValues, zone: FoodContext['zone']): PersonalFoodInput => ({
  ...values,
  entryZone: zone,
});
