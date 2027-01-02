// SCR-082 Weekly meal plan (F-109; web: food/ui/PlanScreen.tsx, the specification): the current week, one block per day
// with its meals. A meal is added to one or more days; the plan is saved whole (C-FO-81) with the held operation id
// (ADR-010). A save keeps locked meals as they are (Question 859), so only the unlocked and added ones are sent; a plan
// with an unlocked item whose meal was deleted is not saved from here. A locked meal has no remove action.
import {
  addedItems,
  dayItems,
  itemName,
  planItemMeta,
  PLAN_WEEKDAYS,
  planSaveInput,
  type AddMealErrors,
  type PlanData,
} from '@reps/app-core/plan';
import { costOptions, mealOptions, NO_TIME_COST, timeOptions, type TimeCostChoice } from '@reps/app-core/time-cost';
import { t, uniqueNames, type MessageKey } from '@reps/i18n';
import { tFoodMarks } from '@reps/i18n/food-marks';
import { baseCommandMessage } from '@reps/i18n/food-keys';
import { tGrocery } from '@reps/i18n/food-grocery';
import { tPlan } from '@reps/i18n/food-plan';
import { tPlanTemplates } from '@reps/i18n/plan-templates';
import { tPrep } from '@reps/i18n/food-prep';
import { tRecipe } from '@reps/i18n/food-recipe';
import { tSlot } from '@reps/i18n/w4food';
import {
  foodPlans,
  weekStartOf,
  type MealPlan,
  type MealPlanInput,
  type MealPlanItem,
  type MealPlanItemInput,
  type Weekday,
} from '@reps/domain-food';
import type { Uuid } from '@reps/shared/ids';
import type { CivilDate } from '@reps/shared/time';
import {
  AppText,
  BackControl,
  Button,
  Checkbox,
  ChoiceGroup,
  ConfirmDialog,
  Chip,
  ErrorCaption,
  Icon,
  Surface,
  ListRow,
  MenuButton,
  Screen,
  StatusBanner,
  TextButton,
  TextField,
  useSubmitErrors,
  type SubmitAttempt,
  useTheme,
} from '@reps/ui-native';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { pendingKey, runWithPending } from '../../platform/journal.ts';
import { confirmDiscard } from '../confirm-discard.ts';
import {
  FEATURE_F_017,
  FEATURE_F_110,
  FEATURE_F_112,
  FEATURE_F_113,
  FEATURE_F_114,
  FEATURE_F_115,
  FEATURE_F_116,
  FEATURE_F_118,
  FEATURE_F_129,
  FEATURE_F_144,
} from '../feature-constants.ts';
import { useJournalContext } from '../journal-context.ts';
import { readFailureText } from '../read-failure.ts';
import { RetryBlock } from '../RetryBlock.tsx';
import { foodRoutes } from '../routes.ts';
import { LoadingLine, Section } from '../ui.tsx';
import { LeaveScope, useConfirmLeave, useLeaveScope } from '../use-confirm-leave.ts';
import { PlanBuilderForm } from './PlanBuilderScreen.tsx';
import { FoodPicker } from './FoodPicker.tsx';
import { MEASURE_KEY, WEEKDAY_KEY } from './shared.ts';
import { usePlanWeeks } from './use-plan-weeks.ts';

/** A save as sent; `removal` marks one that carries no added meal. */
type Pending = { input: MealPlanInput; key: string; removal: boolean };
type PlanItem = MealPlan['items'][number] | MealPlanItemInput;

const MEAL_TONES = ['brand', 'fresh', 'accent'] as const;

export function PlanScreen() {
  const { accountId, today, online } = useJournalContext();
  const theme = useTheme();
  // The day shown; null shows the whole week.
  const [shownDay, setShownDay] = useState<(typeof PLAN_WEEKDAYS)[number] | null>(null);
  const weeks = usePlanWeeks(accountId);
  // The week the added meals belong to, kept so a save after Sunday midnight does not move them to the next week.
  const [addedWeek, setAddedWeek] = useState<CivilDate | null>(null);
  const [added, setAdded] = useState<MealPlanItemInput[]>([]);
  // The submitted save, kept until its result is definitive: a reload may already hold the added meals.
  const [sent, setSent] = useState<Pending | null>(null);
  // The save is built when the question opens: a change made elsewhere meanwhile answers as a stale revision.
  const [removing, setRemoving] = useState<{ pending: Pending; name: string } | null>(null);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<MessageKey | null>(null);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  const weekStart = sent?.input.weekStart ?? (added.length > 0 ? addedWeek : null) ?? weekStartOf(today);
  const [formDirty, setFormDirty] = useState(false);
  // One guard per screen: the unsaved meals, the open add form and the generator together.
  const generator = useLeaveScope();
  useConfirmLeave(added.length > 0 || formDirty || generator.dirty);

  if (accountId === null) return null;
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

  const pendingSave = (kept: MealPlan['items'], more: MealPlanItemInput[], removal: boolean): Pending => ({
    input: planSaveInput(plan, weekStart, kept, more),
    key: pendingKey(accountId, 'food_save_plan', plan?.id ?? 'new', weekStart),
    removal,
  });

  const send = async (pending: Pending): Promise<void> => {
    if (inFlight.current) return;
    setSaved(false);
    if (!online) return setError('error.offlineWrite');
    const { input, key } = pending;
    inFlight.current = true;
    setBusy(true);
    setError(null);
    setSent(pending);
    const done = await runWithPending(key, input, (operationId) =>
      foodPlans.savePlan(input, { operationId, accountId }),
    );
    inFlight.current = false;
    setBusy(false);
    // Offline sent nothing, so what was held before stays; any definitive result drops it (`added` stays on a failure).
    const kind = done.ok ? null : done.error.kind;
    if (kind === 'offline') setSent(sent);
    else if (kind !== 'unconfirmed' && kind !== 'unauthenticated') setSent(null);
    if (done.ok) {
      weeks.adopt(done.value);
      if (!pending.removal) setAdded([]);
      setSaved(true);
      return weeks.reload();
    }
    if (done.error.kind === 'stale_revision' && 'current' in done.error) {
      weeks.adopt(done.error.current);
      return setError('conflict.title');
    }
    if (done.error.kind === 'invalid' && done.error.code === 'too_many') return setError('food.limit.rows');
    setError(baseCommandMessage(done.error) ?? 'error.generic');
  };

  const save = (): void => {
    if (!sent && added.length === 0) return;
    // A kept save goes again as it was, with its key, so the server answers it and writes once.
    void send(sent ?? pendingSave(unlocked, added, false));
  };

  /** How a meal leaves the week, or undefined when it cannot. */
  const removal = (item: PlanItem, name: string): (() => void) | undefined => {
    if (sent || busy) return undefined;
    if (added.includes(item as MealPlanItemInput)) return () => setAdded((prev) => prev.filter((a) => a !== item));
    const others = unlocked.filter((other) => other !== item);
    const saveable = others.every((other) => other.mealSlotId !== null);
    if (!unlocked.includes(item as MealPlan['items'][number]) || !saveable) return undefined;
    return () => setRemoving({ pending: pendingSave(others, [], true), name });
  };

  const activate = async (draft: MealPlan): Promise<void> => {
    if (inFlight.current) return;
    setSaved(false);
    if (!online) return setError('error.offlineWrite');
    inFlight.current = true;
    setBusy(true);
    setError(null);
    const input = { planId: draft.id, baseRevision: draft.revision };
    const done = await runWithPending(pendingKey(accountId, 'food_activate_plan', draft.id), input, (operationId) =>
      foodPlans.activatePlan(input, { operationId, accountId }),
    );
    inFlight.current = false;
    setBusy(false);
    if (done.ok) {
      weeks.adopt(done.value);
      return weeks.reload();
    }
    if (done.error.kind === 'stale_revision' && 'current' in done.error) {
      weeks.adopt(done.error.current);
      return setError('conflict.title');
    }
    setError(baseCommandMessage(done.error) ?? 'error.generic');
  };

  return (
    <Screen scroll>
      <BackControl label={t('action.back')} onPress={foodRoutes.back} />
      <Surface style={{ gap: theme.spacing.space2, padding: theme.spacing.space6 }}>
        <Icon name="calendar" size={24} color={theme.colors.focus} />
        {plan?.status === 'draft' ? <AppText color="muted">{tPlan('food.plan.draft')}</AppText> : null}
        <AppText variant="title" accessibilityRole="header">
          {tPlan('food.plan.title')}
        </AppText>
      </Surface>
      {weeks.load.status === 'loading' ? <LoadingLine /> : null}
      {weeks.load.status === 'error' ? (
        <RetryBlock text={readFailureText(weeks.load.error)} onRetry={weeks.reload} />
      ) : null}
      {data ? (
        <>
          {items.length === 0 ? <AppText color="muted">{tPlan('food.plan.weekEmpty')}</AppText> : null}
          {items.length > 0 ? (
            <AppText accessibilityRole="header" size={18}>
              {tPlan('food.plan.days')}
            </AppText>
          ) : null}
          {items.length > 0 ? (
            <View
              accessibilityLabel={tPlan('food.plan.days')}
              style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.space2 }}
            >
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
            </View>
          ) : null}
          {(items.length === 0 ? [] : shownDay === null ? PLAN_WEEKDAYS : [shownDay]).map((weekday) => {
            const day = t(WEEKDAY_KEY[weekday]);
            const meals = dayItems(items, data.slots, weekday);
            const nameOf = (item: PlanItem) =>
              itemName(data, { recipeId: item.recipeId ?? null, foodId: item.foodId ?? null });
            // The same meal twice in a day gets an ordinal, so no two row menus share a name.
            const mealNames = uniqueNames(meals.map(nameOf));
            return (
              <View key={weekday} style={{ gap: theme.spacing.space2 }}>
                <AppText accessibilityRole="header">{day}</AppText>
                {meals.length === 0 ? (
                  <Surface style={{ alignItems: 'center', gap: theme.spacing.space2, padding: theme.spacing.space6 }}>
                    <Icon name="calendar" color={theme.colors.muted} />
                    <AppText color="muted">{tPlan('food.plan.dayEmpty')}</AppText>
                  </Surface>
                ) : null}
                {meals.map((item, index) => {
                  const named = `${mealNames[index] ?? nameOf(item)}, ${day}`;
                  const remove = removal(item, named);
                  const at = data.slots.findIndex((s) => s.id === item.mealSlotId);
                  const slotName = data.slots[at]?.label ?? tSlot('food.meals.slotNone');
                  return (
                    <ListRow
                      key={index}
                      icon="utensils"
                      iconTone={MEAL_TONES[Math.max(at, 0) % MEAL_TONES.length] ?? 'brand'}
                      title={nameOf(item)}
                      subtitle={[slotName, planItemMeta(data, item as MealPlanItem, undefined)].join(' · ')}
                      trailing={
                        remove ? (
                          <MenuButton
                            label={t('food.entry.menu', { name: named })}
                            closeLabel={t('action.close')}
                            items={[{ label: t('action.delete'), tone: 'danger', onPress: remove }]}
                          />
                        ) : undefined
                      }
                    />
                  );
                })}
              </View>
            );
          })}
          {error ? <StatusBanner tone="error" message={t(error)} /> : null}
          {saved ? <StatusBanner message={tPlan('food.plan.saved')} /> : null}
          {added.length > 0 && !adding && !sent ? <StatusBanner message={tPlan('food.plan.addedUnsaved')} /> : null}
          {/* Why Save and Add are off. Shown only where the review, which can lock the meal, exists. */}
          {blocked && !sent && FEATURE_F_113 ? <AppText>{tPlan('food.plan.deletedSlot')}</AppText> : null}
          {plan && added.length === 0 ? (
            <>
              {FEATURE_F_118 ? (
                <TextButton label={tGrocery('food.grocery.title')} onPress={foodRoutes.grocery} />
              ) : null}
              {FEATURE_F_114 && FEATURE_F_115 && FEATURE_F_017 ? (
                <TextButton label={tPrep('food.prep.title')} onPress={foodRoutes.prep} />
              ) : null}
            </>
          ) : null}
          {adding ? (
            <AddMealForm
              data={data}
              onDirty={setFormDirty}
              onClose={() => setAdding(false)}
              onAdd={(next) => {
                if (added.length === 0) setAddedWeek(weekStartOf(today));
                setSaved(false);
                setAdded((prev) => [...prev, ...next]);
                setAdding(false);
              }}
            />
          ) : (
            <Button
              variant="secondary"
              label={tPlan('food.plan.add')}
              disabled={sent !== null || blocked || busy}
              onPress={() => setAdding(true)}
            />
          )}
          {FEATURE_F_113 && plan && added.length === 0 ? (
            <Button variant="secondary" label={tPlan('food.plan.review')} onPress={foodRoutes.planReview} />
          ) : null}
          {/* A draft is activated as saved, so not while meals wait for a save. */}
          {plan?.status === 'draft' && added.length === 0 && sent === null ? (
            <Button
              variant="secondary"
              label={tPlan('food.plan.activate')}
              disabled={busy}
              onPress={() => void activate(plan)}
            />
          ) : null}
          <Button
            label={tPlan('food.plan.save')}
            disabled={busy || (!sent && (blocked || added.length === 0))}
            onPress={save}
          />
          {FEATURE_F_017 && (FEATURE_F_129 || FEATURE_F_112 || FEATURE_F_110 || FEATURE_F_144) ? (
            // Hidden, not removed, while meals wait for a save: what was typed in the form stays.
            <Surface
              style={{
                display: added.length > 0 ? 'none' : 'flex',
                gap: theme.spacing.space2,
                padding: theme.spacing.space4,
              }}
            >
              <Icon name="star" size={24} color={theme.colors.focus} />
              <AppText accessibilityRole="header">{tPlan('food.plan.new')}</AppText>
              {FEATURE_F_112 || FEATURE_F_129 ? (
                <LeaveScope value={generator.hold}>
                  <PlanBuilderForm variant={FEATURE_F_112 ? 'slots' : 'goal'} grid={false} weeks={weeks} inline />
                </LeaveScope>
              ) : null}
              {FEATURE_F_129 ? (
                <TextButton label={tPlan('food.plan.generate.title')} onPress={foodRoutes.planNew} />
              ) : null}
              {FEATURE_F_112 ? (
                <TextButton label={tPlan('food.plan.slots.title')} onPress={foodRoutes.planSlots} />
              ) : null}
              {FEATURE_F_110 ? (
                <TextButton label={tPlan('food.plan.training.title')} onPress={foodRoutes.planTraining} />
              ) : null}
              {FEATURE_F_144 ? (
                <TextButton label={tPlanTemplates('planTemplates.link')} onPress={foodRoutes.planTemplates} />
              ) : null}
            </Surface>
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
          if (pending) void send(pending);
        }}
        onCancel={() => setRemoving(null)}
      />
    </Screen>
  );
}

function AddMealForm(props: {
  data: PlanData;
  onDirty(dirty: boolean): void;
  onClose(): void;
  onAdd(items: MealPlanItemInput[]): void;
}) {
  const { data, onDirty, onClose, onAdd } = props;
  const [choice, setChoice] = useState<TimeCostChoice>(NO_TIME_COST);
  const [reference, setReference] = useState<string | null>(null);
  const [slot, setSlot] = useState<Uuid | null>(null);
  const [days, setDays] = useState<ReadonlySet<Weekday>>(new Set());
  const [portion, setPortion] = useState('');
  const [errors, setErrors] = useState<AddMealErrors>({});
  const [attempt, setAttempt] = useState<SubmitAttempt | null>(null);
  const fieldRef = useSubmitErrors(attempt);
  const dirty = reference !== null || slot !== null || days.size > 0 || portion !== '';
  useEffect(() => {
    onDirty(dirty);
    return () => onDirty(false);
  }, [dirty, onDirty]);
  const all = data.recipes.length + data.foods.length;
  const options = mealOptions(data, choice);
  const filter = (next: TimeCostChoice) => {
    if (next.time === choice.time && next.cost === choice.cost) return;
    setChoice(next);
    // A choice the filter hides is no longer chosen.
    if (!mealOptions(data, next).some((option) => option.value === reference)) setReference(null);
  };
  const food = data.foods.find((f) => `f:${f.id}` === reference);
  // Grams of cooked food for a recipe; the basis measure for a food.
  const measure = food?.basis === 'per_100_ml' ? 'mL' : 'g';
  const portionLabel = [t('food.detail.portion'), ' (', t(MEASURE_KEY[measure]), ')'].join('');

  const add = (): void => {
    const made = addedItems({ reference, slot, days, portion });
    setErrors(made.ok ? {} : made.error);
    if (made.ok) return onAdd(made.value);
    const fields = (['reference', 'slot', 'days', 'portion'] as const).flatMap((field) => {
      const message = made.error[field];
      return message === undefined ? [] : [{ field, message }];
    });
    setAttempt({ messages: fields.map((f) => f.message), field: fields[0]?.field });
  };
  const cancel = () => (dirty ? confirmDiscard(onClose) : onClose());

  return (
    <Section title={tPlan('food.plan.add')}>
      {all === 0 ? (
        <AppText>{t('food.personal.empty')}</AppText>
      ) : (
        <>
          {FEATURE_F_116 ? (
            <>
              <ChoiceGroup
                legend={tRecipe('food.filter.time')}
                value={choice.time}
                options={timeOptions()}
                onChange={(time) => filter({ ...choice, time })}
              />
              <ChoiceGroup
                legend={tRecipe('food.filter.cost')}
                value={choice.cost}
                options={costOptions()}
                onChange={(cost) => filter({ ...choice, cost })}
              />
              <AppText accessibilityLiveRegion="polite">
                {tRecipe('food.filter.optionsShown', { n: String(options.length) })}
              </AppText>
            </>
          ) : null}
          <FoodPicker
            ref={fieldRef('reference')}
            legend={tFoodMarks('food.compare.food')}
            value={reference}
            options={options}
            onChange={setReference}
            errorText={errors.reference}
          />
          <ChoiceGroup
            ref={fieldRef('slot')}
            legend={tSlot('food.meals.slot')}
            layout="stack"
            value={slot}
            options={data.slots.map((s) => ({ value: s.id, label: s.label }))}
            onChange={setSlot}
            {...(errors.slot ? { errorText: errors.slot } : {})}
          />
          <AppText>{tPlan('food.plan.days')}</AppText>
          {PLAN_WEEKDAYS.map((day, index) => (
            <Checkbox
              key={day}
              {...(index === 0 ? { ref: fieldRef('days') } : {})}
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
          {errors.days ? <ErrorCaption text={errors.days} /> : null}
          <TextField
            ref={fieldRef('portion')}
            label={portionLabel}
            value={portion}
            keyboardType="decimal-pad"
            onChangeText={setPortion}
            {...(errors.portion ? { errorText: errors.portion } : {})}
          />
          <Button label={tPlan('food.plan.add')} onPress={add} />
        </>
      )}
      <Button variant="secondary" label={t('action.cancel')} onPress={cancel} />
    </Section>
  );
}
