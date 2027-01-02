// SCR-082 Weekly meal plan (Task 172, PT-233; F-109; drawing UI-158): the current week, Monday to Sunday, one row per day
// with its meals. "Adaugă o masă în plan" puts one recipe or own food in a meal on one or more days; the plan is saved
// whole (C-FO-81) with the held operation id (ADR-010) and reopens from the database. The add form is not drawn: it is
// the kit's dialog over existing texts. A save keeps locked meals as they are (Question 859), so only the unlocked and
// added ones are sent; a plan with an unlocked item whose meal was deleted (a save refuses it) is not saved from here.
// Each unlocked meal has a row menu that removes it (audit S32): a stored one is a save of the other unlocked ones, after
// a question; an added one only leaves the pending list. A locked meal has no remove control (the server keeps it).
import { useEffect, useId, useRef, useState, type ComponentType, type ReactElement, type ReactNode } from 'react';
import { formatCivilDate, t, type MessageKey } from '@reps/i18n';
import { tFoodMarks } from '@reps/i18n/food-marks';
import { tPlan } from '@reps/i18n/food-plan';
import { tPlanTemplates } from '@reps/i18n/plan-templates';
import { tRecipe } from '@reps/i18n/food-recipe';
import { tSlot } from '@reps/i18n/w4food';
import { pendingKey, runWithPending } from '@reps/backend';
import type { MealPlan, MealPlanInput, MealPlanItem, MealPlanItemInput } from '@reps/domain-food';
import { weekStartOf, type Weekday } from '@reps/domain-food/model';
import { addedItems, planItemMeta, PLAN_WEEKDAYS, planSaveInput, type AddMealErrors } from '@reps/app-core/plan';
import type { Uuid } from '@reps/shared/ids';
import { addDays, type CivilDate } from '@reps/shared/time';
import {
  BackControl,
  Button,
  Checkbox,
  ChoiceGroup,
  afterDialogClosed,
  ConfirmDialog,
  Dialog,
  EmptyState,
  FieldError,
  focusFirstInvalid,
  Icon,
  LoadingState,
  MenuButton,
  NumberField,
  readFailureText,
  StatusTag,
  useDocumentTitle,
  useFocusWhenLost,
  useLeaveGuard,
  useToast,
  uniqueNames,
  ReadError,
  Chip,
} from '../../../ui-kit/index.ts';
import { dayItems, itemName, usePlanWeeks, type PlanAdapters, type PlanData } from './plan-week.ts';
import { baseCommandMessage, MEASURE_KEY, WEEKDAY_KEY, type FoodContext } from './shared.ts';
import { DiscardDialog } from './DiscardDialog.tsx';
import { PlanBuilderForm, type PlanBuilderScreenProps } from './PlanBuilderScreen.tsx';
import { mealOptions, NO_TIME_COST, type TimeCostChoice } from '@reps/app-core/time-cost';
import type { TimeCostFiltersProps } from './TimeCostFilters.tsx';
import './food.css';

export interface PlanScreenProps extends FoodContext, PlanAdapters {
  /** SCR-086, passed only while F-113 is enabled. */
  reviewPath?: string;
  /** RT-135 plan templates, passed only while F-144 is enabled. */
  templatesPath?: string;
  /** The way to SCR-091, passed only while F-118 is enabled (Task 173). */
  groceryLink?: ReactNode;
  /** The ways to the generator screens (Tasks 318, 320, 322), each only while its feature is enabled. */
  builderLinks?: ReactNode;
  /** The generator form drawn inside "Plan nou"; absent while no entry that needs no schedule is enabled. */
  generator?: { variant: 'goal' | 'slots'; recipes: PlanBuilderScreenProps['recipes']; recipeLinks?: ReactNode };
  /** The cook time and cost filters of the add dialog; absent while F-116 is off. */
  Filters?: ComponentType<TimeCostFiltersProps>;
}

/** A save as sent; `removal` marks one that carries no added meal. */
type Pending = { input: MealPlanInput; key: string; removal: boolean };
type PlanItem = MealPlan['items'][number] | MealPlanItemInput;

const MEAL_TONES = [
  { meal: 'food__meal', icon: 'row__icon' },
  { meal: 'food__meal food__meal--fresh', icon: 'row__icon row__icon--fresh' },
  { meal: 'food__meal food__meal--accent', icon: 'row__icon row__icon--accent' },
] as const;

export function PlanScreen(props: PlanScreenProps): ReactElement {
  const { accountId, today, online, nav, plans } = props;
  const weeks = usePlanWeeks(props, accountId);
  const toast = useToast();
  // The week the added meals belong to, kept so a save after Sunday midnight does not move them to the next week.
  const [addedWeek, setAddedWeek] = useState<CivilDate | null>(null);
  const [added, setAdded] = useState<MealPlanItemInput[]>([]);
  // The submitted save, kept until its result is definitive: a reload may already hold the added meals.
  const [sent, setSent] = useState<Pending | null>(null);
  // The save is built when the question opens: a read that lands meanwhile makes new item objects, and a change made
  // elsewhere then answers as a stale revision.
  const [removing, setRemoving] = useState<{ pending: Pending; name: string } | null>(null);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<MessageKey | null>(null);
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  const [leaving, setLeaving] = useState<(() => void) | null>(null);
  const weekStart = sent?.input.weekStart ?? (added.length > 0 ? addedWeek : null) ?? weekStartOf(today);
  useDocumentTitle(tPlan('food.plan.title'));
  useLeaveGuard(added.length > 0, (proceed) => setLeaving(() => proceed));

  const data = weeks.load.status === 'ready' ? weeks.load.value : null;
  const plan = data ? weeks.planOf(data, weekStart) : null;
  const locked = plan?.items.filter((item) => item.locked) ?? [];
  const unlocked = plan?.items.filter((item) => !item.locked) ?? [];
  const blocked = unlocked.some((item) => item.mealSlotId === null);
  // A save never changes a locked item, so the stored ones stand beside what was sent even after a reload.
  const items: PlanItem[] = [
    ...locked,
    // A removal does not send the added meals, so they stay beside what was sent.
    ...(sent ? [...sent.input.items, ...(sent.removal ? added : [])] : [...unlocked, ...added]),
  ];

  // Every unlocked item goes back as it is; the server keeps the locked ones.
  const pendingSave = (kept: MealPlan['items'], more: MealPlanItemInput[], removal: boolean): Pending => ({
    input: planSaveInput(plan, weekStart, kept, more),
    key: pendingKey(accountId, 'food_save_plan', plan?.id ?? 'new', weekStart),
    removal,
  });

  const save = async (): Promise<void> => {
    if (!sent && added.length === 0) return;
    // A kept save goes again as it was, with its key, so the server answers it and writes once.
    await send(sent ?? pendingSave(unlocked, added, false));
  };

  /** How a meal leaves the week, or undefined when it cannot. */
  const removal = (item: PlanItem, name: string): (() => void) | undefined => {
    if (sent || busy) return undefined;
    if (added.includes(item as MealPlanItemInput)) return () => setAdded((prev) => prev.filter((a) => a !== item));
    const others = unlocked.filter((other) => other !== item);
    const saveable = others.every((other) => other.mealSlotId !== null);
    return unlocked.includes(item as MealPlan['items'][number]) && saveable
      ? () => setRemoving({ pending: pendingSave(others, [], true), name })
      : undefined;
  };

  const send = async (pending: Pending): Promise<void> => {
    if (inFlight.current) return;
    if (!online) return setError('error.offlineWrite');
    const { input, key } = pending;
    inFlight.current = true;
    setBusy(true);
    setError(null);
    setSent(pending);
    const done = await runWithPending(key, input, (operationId) => plans.savePlan(input, { operationId, accountId }));
    inFlight.current = false;
    setBusy(false);
    // Offline sent nothing, so what was held before stays; any definitive result drops it (`added` stays on a failure).
    const kind = done.ok ? null : done.error.kind;
    if (kind === 'offline') setSent(sent);
    else if (kind !== 'unconfirmed' && kind !== 'unauthenticated') setSent(null);
    if (done.ok) {
      weeks.adopt(done.value);
      if (!pending.removal) setAdded([]);
      toast.show({ tone: 'ok', text: tPlan('food.plan.saved') });
      return weeks.reload();
    }
    if (done.error.kind === 'stale_revision' && 'current' in done.error) {
      weeks.adopt(done.error.current);
      return setError('conflict.title');
    }
    if (done.error.kind === 'invalid' && done.error.code === 'too_many') return setError('food.limit.rows');
    setError(baseCommandMessage(done.error) ?? 'error.generic');
  };

  const heading = useRef<HTMLHeadingElement>(null);
  const [shownDay, setShownDay] = useState<Weekday | null>(null);
  // Removing a meal takes its row menu with it.
  useFocusWhenLost(data ? items.length : null, () => heading.current);
  const activate = async (draft: MealPlan): Promise<void> => {
    if (inFlight.current) return;
    if (!online) return setError('error.offlineWrite');
    inFlight.current = true;
    setBusy(true);
    setError(null);
    const input = { planId: draft.id, baseRevision: draft.revision };
    const done = await runWithPending(pendingKey(accountId, 'food_activate_plan', draft.id), input, (operationId) =>
      plans.activatePlan(input, { operationId, accountId }),
    );
    inFlight.current = false;
    setBusy(false);
    if (done.ok) {
      weeks.adopt(done.value);
      // The button goes away with the draft mark, so the heading takes the focus.
      heading.current?.focus();
      return weeks.reload();
    }
    if (done.error.kind === 'stale_revision' && 'current' in done.error) {
      weeks.adopt(done.error.current);
      return setError('conflict.title');
    }
    setError(baseCommandMessage(done.error) ?? 'error.generic');
  };

  return (
    <div className="screen food">
      <BackControl label={t('action.back')} onPress={() => nav.back(nav.day(today))} />
      <div className="card food__plan-hero">
        <span className="food__plan-hero-icon">
          <Icon name="calendar" size={24} />
        </span>
        {plan?.status === 'draft' ? <StatusTag tone="warn" text={tPlan('food.plan.draft')} /> : null}
        <h1 ref={heading} tabIndex={-1} className="screen__title">
          {tPlan('food.plan.title')}
        </h1>
      </div>
      {weeks.load.status === 'loading' ? <LoadingState rows={7} /> : null}
      {weeks.load.status === 'error' ? (
        <ReadError text={readFailureText(weeks.load.error)} onRetry={weeks.reload} />
      ) : null}
      {data ? (
        <>
          {items.length === 0 ? <EmptyState text={tPlan('food.plan.weekEmpty')} /> : null}
          {items.length > 0 ? <h2 className="food__plan-heading">{tPlan('food.plan.days')}</h2> : null}
          {items.length > 0 ? (
            <div role="group" aria-label={tPlan('food.plan.days')} className="food__day-chips">
              <Chip
                text={tPlan('food.plan.wholeWeek')}
                selected={shownDay === null}
                onPress={() => setShownDay(null)}
              />
              {PLAN_WEEKDAYS.map((weekday) => (
                <Chip
                  key={weekday}
                  text={t(WEEKDAY_KEY[weekday])}
                  selected={shownDay === weekday}
                  onPress={() => setShownDay(weekday)}
                />
              ))}
            </div>
          ) : null}
          <ul className="food__plan-week" aria-label={tPlan('food.plan.days')} hidden={items.length === 0}>
            {(items.length === 0 ? [] : shownDay === null ? PLAN_WEEKDAYS : [shownDay]).map((weekday) => {
              const day = t(WEEKDAY_KEY[weekday]);
              const meals = dayItems(items, data.slots, weekday);
              // The same meal twice in a day gets an ordinal, so no two row menus share a name.
              const mealNames = uniqueNames(
                meals.map((m) => itemName(data, { recipeId: m.recipeId ?? null, foodId: m.foodId ?? null })),
              );
              return (
                <li key={weekday}>
                  <span className="food__plan-day">
                    {[day, formatCivilDate(addDays(weekStart, weekday - 1), 'dayMonth')].join(', ')}
                  </span>
                  {meals.length === 0 ? (
                    <div className="food__plan-none">
                      <span className="row__icon">
                        <Icon name="calendar" />
                      </span>
                      <span className="food__meta">{tPlan('food.plan.dayEmpty')}</span>
                    </div>
                  ) : null}
                  {meals.length > 0 ? (
                    <ul className="food__meals">
                      {meals.map((item, index) => {
                        const name = itemName(data, { recipeId: item.recipeId ?? null, foodId: item.foodId ?? null });
                        const named = `${mealNames[index] ?? name}, ${day}`;
                        const remove = removal(item, named);
                        const at = data.slots.findIndex((s) => s.id === item.mealSlotId);
                        const tone = MEAL_TONES[Math.max(at, 0) % MEAL_TONES.length] ?? MEAL_TONES[0];
                        return (
                          <li key={index} className={tone.meal}>
                            <span className={tone.icon}>
                              <Icon name="utensils" />
                            </span>
                            <span className="food__meal-text">
                              <span className="food__meal-slot">
                                {data.slots[at]?.label ?? tSlot('food.meals.slotNone')}
                              </span>
                              <span className="food__meal-name">{name}</span>
                            </span>
                            <span className="badge">{planItemMeta(data, item as MealPlanItem, undefined)}</span>
                            {remove ? (
                              <MenuButton
                                label={t('food.entry.menu', { name: named })}
                                items={[{ label: t('action.delete'), tone: 'danger', onSelect: remove }]}
                              />
                            ) : null}
                          </li>
                        );
                      })}
                    </ul>
                  ) : null}
                </li>
              );
            })}
          </ul>
          <p role="alert" className="field__error">
            {error ? t(error) : ''}
          </p>
          {/* Cleared while the dialog is open, so each add is announced again. */}
          <p role="status">{added.length > 0 && !adding && !sent ? tPlan('food.plan.addedUnsaved') : ''}</p>
          {/* Why Save and Add are off. Shown only where the review, which can lock the meal, exists. */}
          {blocked && !sent && props.reviewPath !== undefined ? <p>{tPlan('food.plan.deletedSlot')}</p> : null}
          <div className="btn-group btn-group--stack">
            <Button
              variant="secondary"
              icon="plus"
              locked={sent !== null || blocked || busy}
              onPress={() => {
                setAdding(true);
              }}
            >
              {tPlan('food.plan.add')}
            </Button>
            <div className="btn-group food__plan-pair">
              {props.reviewPath !== undefined && plan && added.length === 0 ? (
                <a className="btn btn--secondary" href={nav.href(props.reviewPath)}>
                  {tPlan('food.plan.review')}
                </a>
              ) : null}
              {/* A draft is activated as saved, so not while meals wait for a save. */}
              {plan?.status === 'draft' && added.length === 0 && sent === null ? (
                <Button variant="secondary" locked={busy} onPress={() => void activate(plan)}>
                  {tPlan('food.plan.activate')}
                </Button>
              ) : null}
            </div>
            <Button
              variant="primary"
              busy={busy}
              locked={!sent && blocked}
              {...(!sent && !blocked && added.length === 0 ? { blockedReason: tPlan('food.plan.nothingToSave') } : {})}
              onPress={() => void save()}
            >
              {tPlan('food.plan.save')}
            </Button>
          </div>
          {plan && added.length === 0 && props.groceryLink ? (
            <div className="list food__more">{props.groceryLink}</div>
          ) : null}
          {props.builderLinks || props.generator || props.templatesPath ? (
            // Hidden, not removed, while meals wait for a save: what was typed in the form stays.
            <section className="card" aria-labelledby="plan-new" hidden={added.length > 0}>
              <div className="card__header">
                <h2 id="plan-new" className="card__title">
                  {tPlan('food.plan.new')}
                </h2>
                <span className="food__plan-hero-spark">
                  <Icon name="star" size={24} />
                </span>
              </div>
              {props.generator ? (
                <PlanBuilderForm
                  {...props}
                  {...props.generator}
                  grid={false}
                  planPath={nav.day(today)}
                  weeks={weeks}
                  inline
                />
              ) : null}
              {props.builderLinks || props.templatesPath ? (
                <div className="list food__more">
                  {props.builderLinks}
                  {props.templatesPath ? (
                    <a className="link link--standalone" href={nav.href(props.templatesPath)}>
                      {tPlanTemplates('planTemplates.link')}
                    </a>
                  ) : null}
                </div>
              ) : null}
            </section>
          ) : null}
          {adding ? (
            <AddMealDialog
              data={data}
              {...(props.Filters ? { Filters: props.Filters } : {})}
              onClose={() => setAdding(false)}
              onAdd={(next) => {
                if (added.length === 0) setAddedWeek(weekStartOf(today));
                setAdded((prev) => [...prev, ...next]);
                setAdding(false);
              }}
            />
          ) : null}
        </>
      ) : null}
      <ConfirmDialog
        open={removing !== null}
        title={t('a11y.itemAction', { action: t('action.delete'), item: removing?.name ?? '' })}
        confirmLabel={t('action.delete')}
        cancelLabel={t('action.cancel')}
        tone="danger"
        onConfirm={() => {
          const pending = removing?.pending;
          setRemoving(null);
          afterDialogClosed(() => {
            heading.current?.focus();
            if (pending) void send(pending);
          });
        }}
        onCancel={() => setRemoving(null)}
      />
      <ConfirmDialog
        open={leaving !== null}
        title={t('food.form.discard.title')}
        confirmLabel={t('food.form.discard')}
        cancelLabel={t('food.form.keepEditing')}
        tone="danger"
        onConfirm={() => {
          const proceed = leaving;
          setLeaving(null);
          setAdded([]);
          setSent(null);
          afterDialogClosed(() => proceed?.());
        }}
        onCancel={() => setLeaving(null)}
      />
    </div>
  );
}

function AddMealDialog(props: {
  data: PlanData;
  Filters?: ComponentType<TimeCostFiltersProps>;
  onClose(): void;
  onAdd(items: MealPlanItemInput[]): void;
}): ReactElement {
  const { data, onClose, onAdd, Filters } = props;
  const [choice, setChoice] = useState<TimeCostChoice>(NO_TIME_COST);
  const [reference, setReference] = useState<string | null>(null);
  const [slot, setSlot] = useState<Uuid | null>(null);
  const [days, setDays] = useState<ReadonlySet<Weekday>>(new Set());
  const [portion, setPortion] = useState('');
  const [errors, setErrors] = useState<AddMealErrors>({});
  const box = useRef<HTMLDivElement>(null);
  const daysErrorId = useId();
  const [asking, setAsking] = useState(false);
  const dirty = reference !== null || slot !== null || days.size > 0 || portion !== '';
  // A refused add: the first invalid field takes focus once the errors are rendered.
  useEffect(() => focusFirstInvalid(box.current), [errors]);
  const all = data.recipes.length + data.foods.length;
  const options = mealOptions(data, choice);
  const food = data.foods.find((f) => `f:${f.id}` === reference);
  // Grams of cooked food for a recipe; the basis measure for a food.
  const measure = food?.basis === 'per_100_ml' ? 'mL' : 'g';
  const portionLabel = `${t('food.detail.portion')} (${t(MEASURE_KEY[measure])})`;

  const add = (): void => {
    const made = addedItems({ reference, slot, days, portion });
    setErrors(made.ok ? {} : made.error);
    if (made.ok) onAdd(made.value);
  };

  return (
    <Dialog
      title={tPlan('food.plan.add')}
      open
      onClose={onClose}
      dirty={dirty}
      onDiscardRequest={() => setAsking(true)}
      footer={
        all > 0 ? (
          <Button variant="primary" onPress={add}>
            {tPlan('food.plan.add')}
          </Button>
        ) : undefined
      }
    >
      {all === 0 ? (
        <p>{t('food.personal.empty')}</p>
      ) : (
        <div ref={box} className="food__edit">
          {Filters ? (
            <>
              <Filters
                value={choice}
                onChange={(next) => {
                  setChoice(next);
                  // A choice the filter hides is no longer chosen.
                  if (!mealOptions(data, next).some((option) => option.value === reference)) setReference(null);
                }}
              />
              <p role="status">{tRecipe('food.filter.optionsShown', { n: String(options.length) })}</p>
            </>
          ) : null}
          <ChoiceGroup
            legend={tFoodMarks('food.compare.food')}
            appearance="radios"
            value={reference}
            options={options}
            onChange={setReference}
            {...(errors.reference ? { error: errors.reference } : {})}
          />
          <ChoiceGroup
            legend={tSlot('food.meals.slot')}
            value={slot}
            options={data.slots.map((s) => ({ value: s.id, label: s.label }))}
            onChange={setSlot}
            {...(errors.slot ? { error: errors.slot } : {})}
          />
          <fieldset
            className="choice"
            aria-describedby={errors.days ? daysErrorId : undefined}
            aria-invalid={errors.days ? true : undefined}
          >
            <legend className="field__label">{tPlan('food.plan.days')}</legend>
            {PLAN_WEEKDAYS.map((day) => (
              <Checkbox
                key={day}
                label={t(WEEKDAY_KEY[day])}
                checked={days.has(day)}
                onChange={(on) => {
                  const next = new Set(days);
                  if (on) next.add(day);
                  else next.delete(day);
                  setDays(next);
                }}
              />
            ))}
            {errors.days ? <FieldError id={daysErrorId} message={errors.days} /> : null}
          </fieldset>
          <NumberField
            label={portionLabel}
            value={portion}
            onChange={setPortion}
            {...(errors.portion ? { error: errors.portion } : {})}
          />
        </div>
      )}
      <DiscardDialog open={asking} onKeep={() => setAsking(false)} onDiscard={onClose} />
    </Dialog>
  );
}
