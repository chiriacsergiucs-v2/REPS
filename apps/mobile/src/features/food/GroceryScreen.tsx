// SCR-091 Grocery list (web: food/ui/GroceryScreen.tsx; F-118, drawing UI-167): the owner's one list, ticked while
// shopping. An empty list is filled from this week's plan (F-109), from diary days or from chosen recipes; a filled one is
// never rebuilt. One command runs at a time and every list control waits for it; an unconfirmed one is resent as it was,
// with its operation id (ADR-010), and the list shown is the answered or read one with the higher revision.
import { t } from '@reps/i18n';
import { GROCERY_UNITS, groceryLineSave, groceryQuantityText, groceryUnitLabel } from '@reps/app-core/grocery';
import { tGrocery } from '@reps/i18n/food-grocery';
import { tPlan } from '@reps/i18n/food-plan';
import { baseCommandMessage } from '@reps/i18n/food-keys';
import {
  foodGrocery,
  foodPlans,
  foodRecipes,
  readDecimal,
  weekPlan,
  weekStartOf,
  type GroceryBuild,
  type GroceryError,
  type GroceryItem,
  type GroceryList,
  type GrocerySave,
  type GroceryUnit,
  type MealPlan,
  type Recipe,
} from '@reps/domain-food';
import { compareDecimals, type Decimal } from '@reps/shared/decimal';
import type { AccountId, OperationId, Uuid } from '@reps/shared/ids';
import { ok, type Result } from '@reps/shared/result';
import { parseCivilDate, type CivilDate } from '@reps/shared/time';
import {
  AppText,
  BackControl,
  BottomSheet,
  Button,
  Card,
  List,
  ProgressRing,
  TextButton,
  Checkbox,
  ChoiceGroup,
  ConfirmDialog,
  ErrorCaption,
  MenuButton,
  Screen,
  StatusBanner,
  TextField,
  useAnnounce,
  useSubmitErrors,
  useTheme,
  type SubmitAttempt,
} from '@reps/ui-native';
import { useRef, useState } from 'react';
import { View } from 'react-native';
import { pendingKey, runWithPending, type CommandError } from '../../platform/journal.ts';
import { DateField } from '../DateField.tsx';
import { FEATURE_F_109 } from '../feature-constants.ts';
import { useJournalContext } from '../journal-context.ts';
import { RetryBlock } from '../RetryBlock.tsx';
import { foodRoutes, strengthRoutes } from '../routes.ts';
import { LoadingLine } from '../ui.tsx';
import { useLoad } from '../useLoad.ts';

type Props = { accountId: AccountId; online: boolean; today: CivilDate };

/** One command as it was sent; kept while unconfirmed so a retry is the same intent. */
type Action = {
  /** The answered list is the whole new state: nothing is read again. */
  noReread?: boolean;
  /** A build from diary entries. */
  diary?: boolean;
  key: string;
  input: unknown;
  send: (operationId: OperationId) => Promise<Result<GroceryList, CommandError<GroceryError>>>;
  /** Runs on the confirmed answer. */
  done?: (list: GroceryList) => void;
};

export function GroceryScreen() {
  const { accountId, online, today } = useJournalContext();
  if (accountId === null) return null;
  return <Grocery key={accountId} accountId={accountId} online={online} today={today} />;
}

async function readGrocery(accountId: AccountId) {
  const [list, made, planned] = await Promise.all([
    foodGrocery.readList({ accountId }),
    foodRecipes.listRecipes({ accountId }),
    FEATURE_F_109 ? foodPlans.listPlans({ accountId }) : Promise.resolve(ok<MealPlan[]>([])),
  ]);
  if (!list.ok) return list;
  if (!made.ok) return made;
  if (!planned.ok) return planned;
  return ok({ list: list.value, recipes: made.value, plans: planned.value });
}

function Grocery({ accountId, online, today }: Props) {
  const theme = useTheme();
  const [load, reload] = useLoad(() => readGrocery(accountId), {
    key: accountId,
    onUnauthenticated: strengthRoutes.signIn,
  });
  const [answered, setAnswered] = useState<GroceryList | null>(null);
  const [held, setHeld] = useState<Action | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [said, setSaid] = useState('');
  const [dialog, setDialog] = useState<'add' | 'diary' | 'recipes' | 'clear' | null>(null);
  const [collapsed, setCollapsed] = useState(false);
  const [editing, setEditing] = useState<GroceryItem | null>(null);
  const [removing, setRemoving] = useState<{ id: Uuid; name: string } | null>(null);
  /** Recipes of the last build that have no ingredient rows, so gave no lines. */
  const [skipped, setSkipped] = useState<string[]>([]);
  const inFlight = useRef(false);
  useAnnounce(said, { everywhere: true });

  const data = load.status === 'ready' ? load.value : null;
  // A read that started before a command may answer after it: the higher revision wins.
  const list = answered && (data?.list?.revision ?? 0) < answered.revision ? answered : (data?.list ?? null);
  const items = list?.items ?? [];
  const bought = items.filter((item) => item.checked).length;
  const locked = busy || held !== null;

  /** Opening or closing a sheet by hand drops the message of what came before. */
  const show = (next: typeof dialog, item: GroceryItem | null = null) => {
    setEditing(item);
    setError(null);
    setDialog(next);
  };

  const run = async (action: Action): Promise<void> => {
    if (inFlight.current) return;
    if (!online) return setError(t('error.offlineWrite'));
    inFlight.current = true;
    setBusy(true);
    setError(null);
    setSaid('');
    const done = await runWithPending(action.key, action.input, action.send);
    inFlight.current = false;
    setBusy(false);
    if (done.ok) {
      setHeld(null);
      setAnswered((prev) => (prev && prev.revision > done.value.revision ? prev : done.value));
      action.done?.(done.value);
      return action.noReread ? undefined : reload();
    }
    const failure = done.error;
    if (failure.kind === 'offline') return setError(t('error.offlineWrite'));
    // Not definitive: the command is kept and resent as it was.
    if (failure.kind === 'unconfirmed' || failure.kind === 'unauthenticated') {
      setHeld(action);
      setDialog(null);
      if (failure.kind === 'unauthenticated') setError(t('auth.expired'));
      return;
    }
    setHeld(null);
    // The list changed elsewhere (filled, or the item is gone): read it again.
    if (failure.kind === 'not_found' || (failure.kind === 'invalid' && failure.field === 'list')) {
      setDialog(null);
      setError(t('conflict.title'));
      return reload();
    }
    // Only a build from the diary has a period that can be shortened.
    if (failure.kind === 'invalid' && failure.code === 'too_many') {
      return setError(t(failure.field === 'items' && action.diary ? 'food.limit.period' : 'food.limit.rows'));
    }
    setError(t(baseCommandMessage(failure) ?? 'error.generic'));
  };

  const save = (target: string, input: GrocerySave, done?: () => void): void => {
    void run({
      key: pendingKey(accountId, 'food_save_grocery_list', target),
      input,
      send: (operationId) => foodGrocery.saveList(input, { operationId, accountId }),
      ...(done ? { done } : {}),
    });
  };

  const build = (input: GroceryBuild, nothing: string): void => {
    const plan = data?.plans.find((p) => p.id === input.planId);
    const used = new Set<Uuid | null>(input.recipeIds ?? plan?.items.map((item) => item.recipeId) ?? []);
    const without = (data?.recipes ?? [])
      .filter((r) => used.has(r.id) && r.ingredients.length === 0)
      .map((r) => r.name);
    setSkipped([]);
    void run({
      key: pendingKey(accountId, 'food_build_grocery_list'),
      input,
      diary: input.from !== undefined,
      send: (operationId) => foodGrocery.buildList(input, { operationId, accountId }),
      done: (built) => {
        setDialog(null);
        setSkipped(without);
        if (built.items.length === 0) setError(without.length > 0 ? tGrocery('food.grocery.noLines') : nothing);
      },
    });
  };

  const fromPlan = (): void => {
    const plan = weekPlan(data?.plans ?? [], weekStartOf(today));
    if (!plan) return setError(tPlan('food.plan.dayEmpty'));
    build({ planId: plan.id }, tPlan('food.plan.dayEmpty'));
  };

  const check = (item: GroceryItem, checked: boolean): void => {
    const input = { itemId: item.id, checked };
    void run({
      key: pendingKey(accountId, 'food_check_grocery_item', item.id),
      input,
      noReread: true,
      send: (operationId) => foodGrocery.checkItem(input, { operationId, accountId }),
    });
  };

  const rows = (checked: boolean) => {
    const shown = items.filter((item) => item.checked === checked);
    if (shown.length === 0) return null;
    return (
      <Card
        title={tGrocery(checked ? 'food.grocery.bought' : 'food.grocery.toBuy') + ' · ' + String(shown.length)}
        action={
          checked ? (
            <TextButton
              label={tGrocery(collapsed ? 'food.grocery.expand' : 'food.grocery.collapse')}
              onPress={() => setCollapsed(!collapsed)}
            />
          ) : null
        }
      >
        {checked && collapsed ? null : (
          <List plain>
            {shown.map((item) => {
              const source = item.recipeId ? data?.recipes.find((r) => r.id === item.recipeId) : null;
              const name = item.label ?? t('food.entry.unnamed');
              return (
                <View
                  key={item.id}
                  style={{
                    paddingHorizontal: theme.spacing.space4,
                    paddingVertical: theme.spacing.space2,
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: theme.spacing.space2,
                  }}
                >
                  <View style={{ flex: 1 }}>
                    <Checkbox
                      label={[name, groceryQuantityText(item)].join(' · ')}
                      checked={item.checked}
                      disabled={locked}
                      onChange={(on) => check(item, on)}
                    />
                    {source ? (
                      <AppText variant="caption" color="muted">
                        {tGrocery('food.grocery.source', { name: source.name })}
                      </AppText>
                    ) : null}
                  </View>
                  <MenuButton
                    label={t('food.entry.menu', { name })}
                    closeLabel={t('action.cancel')}
                    disabled={locked}
                    items={[
                      ...(!item.checked && GROCERY_UNITS.includes(item.unit)
                        ? [{ label: t('action.edit'), onPress: () => show('add', item) }]
                        : []),
                      { label: t('action.delete'), tone: 'danger', onPress: () => setRemoving({ id: item.id, name }) },
                    ]}
                  />
                </View>
              );
            })}
          </List>
        )}
      </Card>
    );
  };

  return (
    <Screen scroll>
      <BackControl label={t('action.back')} onPress={foodRoutes.back} />
      <AppText variant="title" accessibilityRole="header">
        {tGrocery('food.grocery.title')}
      </AppText>
      {load.status === 'loading' ? <LoadingLine /> : null}
      {load.status === 'error' ? <RetryBlock error={load.error} onRetry={reload} /> : null}
      {data ? (
        <>
          {items.length > 0 ? (
            <Card>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.space4 }}>
                <ProgressRing size={64} fraction={bought / items.length} />
                <View style={{ flex: 1 }}>
                  <AppText variant="title">
                    {tGrocery('food.grocery.progress', { count: String(bought), total: String(items.length) })}
                  </AppText>
                  <AppText color="muted">
                    {tGrocery(bought === items.length ? 'food.grocery.complete' : 'food.grocery.bought')}
                  </AppText>
                </View>
              </View>
            </Card>
          ) : null}
          <Button icon="plus" disabled={locked} label={tGrocery('food.grocery.add')} onPress={() => show('add')} />
          {items.length === 0 ? (
            <Card title={tGrocery('food.grocery.start')}>
              {FEATURE_F_109 ? (
                <Button
                  variant="secondary"
                  disabled={locked}
                  label={tGrocery('food.grocery.fromPlan')}
                  onPress={fromPlan}
                />
              ) : null}
              <Button
                variant="secondary"
                disabled={locked}
                label={tGrocery('food.grocery.fromDiary')}
                onPress={() => show('diary')}
              />
              {data.recipes.length > 0 ? (
                <Button
                  variant="secondary"
                  disabled={locked}
                  label={tGrocery('food.grocery.fromRecipe')}
                  onPress={() => show('recipes')}
                />
              ) : null}
            </Card>
          ) : null}
          {skipped.length > 0 ? (
            <StatusBanner message={tGrocery('food.grocery.notIncluded', { names: skipped.join(', ') })} />
          ) : null}
          {rows(false)}
          {rows(true)}
          {busy ? <AppText accessibilityLiveRegion="polite">{t('state.saving')}</AppText> : null}
          {!busy && held ? (
            <>
              <StatusBanner tone="error" message={t('state.unconfirmed')} />
              <Button variant="secondary" label={t('action.retry')} onPress={() => void run(held)} />
            </>
          ) : null}
          {error && dialog === null ? <StatusBanner tone="error" message={error} /> : null}

          {items.length > 0 ? (
            <Button
              variant="danger"
              disabled={locked}
              label={tGrocery('food.grocery.clear')}
              onPress={() => show('clear')}
            />
          ) : null}
        </>
      ) : null}
      {dialog === 'add' ? (
        <AddItemSheet
          item={editing}
          busy={busy}
          error={error}
          onClose={() => show(null)}
          onAdd={(line) => {
            const input = groceryLineSave(editing ? (items.find((i) => i.id === editing.id) ?? editing) : null, line);
            if (!input || (editing && !items.some((i) => i.id === editing.id))) return setError(t('conflict.title'));
            save(editing ? 'edit:' + editing.id : 'add', input, () => {
              setDialog(null);
              setSaid(
                editing
                  ? tGrocery('food.grocery.updated', { item: line.label })
                  : tPlan('food.plan.added', { item: line.label }),
              );
            });
          }}
        />
      ) : null}
      {dialog === 'diary' ? (
        <DiarySheet
          today={today}
          busy={busy}
          error={error}
          onClose={() => show(null)}
          onBuild={(range) => build(range, t('food.report.empty'))}
        />
      ) : null}
      {dialog === 'recipes' && data ? (
        <RecipesSheet
          recipes={data.recipes}
          busy={busy}
          error={error}
          onClose={() => show(null)}
          onBuild={(recipeIds) => build({ recipeIds }, tGrocery('food.grocery.noLines'))}
        />
      ) : null}
      <ConfirmDialog
        open={removing !== null}
        title={t('a11y.itemAction', { action: t('action.delete'), item: removing?.name ?? '' })}
        confirmLabel={t('action.delete')}
        cancelLabel={t('action.cancel')}
        tone="danger"
        onConfirm={() => {
          if (!removing) return;
          const { id } = removing;
          setRemoving(null);
          save(`remove:${id}`, { removeIds: [id] });
        }}
        onCancel={() => setRemoving(null)}
      />
      <ConfirmDialog
        open={dialog === 'clear'}
        title={tGrocery('food.grocery.clear')}
        body={tGrocery('food.grocery.clearConfirm')}
        confirmLabel={tGrocery('food.grocery.clear')}
        cancelLabel={t('action.cancel')}
        tone="danger"
        onConfirm={() => {
          setDialog(null);
          setSkipped([]);
          // Only the lines on screen are named, so one added elsewhere since stays.
          save('clear', { removeIds: items.map((item) => item.id) });
        }}
        onCancel={() => show(null)}
      />
    </Screen>
  );
}

type SheetBase = { busy: boolean; error: string | null; onClose: () => void };

type AddErrors = Partial<Record<'name' | 'quantity' | 'unit', string>>;

function AddItemSheet(
  props: SheetBase & { item: GroceryItem | null; onAdd: (line: NonNullable<GrocerySave['add']>[number]) => void },
) {
  const [name, setName] = useState(props.item?.label ?? '');
  const [quantity, setQuantity] = useState<string>(props.item?.quantity ?? '');
  const [unit, setUnit] = useState<GroceryUnit | null>(props.item?.unit ?? null);
  const [errors, setErrors] = useState<AddErrors>({});
  const [attempt, setAttempt] = useState<SubmitAttempt | null>(null);
  const fieldRef = useSubmitErrors(attempt);
  // Asked inside the sheet: iOS presents no alert over a modal that is up.
  const [asking, setAsking] = useState(false);
  const dirty =
    name !== (props.item?.label ?? '') ||
    quantity !== (props.item?.quantity ?? '') ||
    unit !== (props.item?.unit ?? null);

  const submit = (): void => {
    const amount = readDecimal(quantity);
    const positive = amount !== null && compareDecimals(amount, '0' as Decimal) > 0;
    const found: AddErrors = {};
    if (name.trim() === '') found.name = t('food.savedMeal.nameRequired');
    if (!positive) found.quantity = t(amount === null ? 'form.number' : 'food.targets.invalid');
    if (unit === null) found.unit = tPlan('food.plan.choiceNeeded');
    setErrors(found);
    const messages = Object.values(found);
    if (messages.length > 0) setAttempt({ messages, field: Object.keys(found)[0] });
    if (name.trim() === '' || !positive || unit === null) return;
    props.onAdd({ label: name.trim(), quantity: amount, unit });
  };

  return (
    <BottomSheet
      open
      title={props.item ? t('action.edit') : tGrocery('food.grocery.add')}
      closeOnBackdrop={!dirty}
      onClose={() => (dirty ? setAsking(true) : props.onClose())}
    >
      {asking ? (
        <>
          <AppText accessibilityRole="alert">{t('form.discardText')}</AppText>
          <Button variant="secondary" label={t('note.keepEditing')} onPress={() => setAsking(false)} />
          <Button variant="danger" label={t('food.form.discard')} onPress={props.onClose} />
        </>
      ) : (
        <>
          <TextField
            ref={fieldRef('name')}
            label={t('food.personal.name')}
            value={name}
            onChangeText={setName}
            maxLength={2000}
            {...(errors.name ? { errorText: errors.name } : {})}
          />
          <TextField
            ref={fieldRef('quantity')}
            label={t('food.targets.amount')}
            keyboardType="decimal-pad"
            value={quantity}
            onChangeText={setQuantity}
            {...(errors.quantity ? { errorText: errors.quantity } : {})}
          />
          <ChoiceGroup
            ref={fieldRef('unit')}
            legend={t('food.form.unit')}
            value={unit}
            options={GROCERY_UNITS.map((value) => ({ value, label: groceryUnitLabel(value) }))}
            onChange={setUnit}
            {...(errors.unit ? { errorText: errors.unit } : {})}
          />
          {props.error ? <StatusBanner tone="error" message={props.error} /> : null}
          <Button
            label={props.item ? t('action.saveChanges') : tGrocery('food.grocery.add')}
            disabled={props.busy || (!!props.item && !dirty)}
            onPress={submit}
          />
          <Button
            variant="secondary"
            label={t('action.cancel')}
            onPress={() => (dirty ? setAsking(true) : props.onClose())}
          />
        </>
      )}
    </BottomSheet>
  );
}

function DiarySheet(props: SheetBase & { today: CivilDate; onBuild: (range: GroceryBuild) => void }) {
  const [from, setFrom] = useState<string>(props.today);
  const [to, setTo] = useState<string>(props.today);
  const [problem, setProblem] = useState<string | null>(null);

  const submit = (): void => {
    const a = parseCivilDate(from);
    const b = parseCivilDate(to);
    if (!a.ok || !b.ok) return setProblem(t('food.report.rangeMissing'));
    if (a.value > b.value) return setProblem(t('food.report.rangeInvalid'));
    setProblem(null);
    props.onBuild({ from: a.value, to: b.value });
  };
  const message = problem ?? props.error;

  return (
    <BottomSheet open title={tGrocery('food.grocery.fromDiary')} onClose={props.onClose}>
      <DateField label={t('food.report.from')} value={from} initial={props.today} onChange={setFrom} />
      <DateField label={t('food.report.to')} value={to} initial={props.today} onChange={setTo} />
      {message ? <StatusBanner tone="error" message={message} /> : null}
      <Button label={t('action.continue')} disabled={props.busy} onPress={submit} />
      <Button variant="secondary" label={t('action.cancel')} onPress={props.onClose} />
    </BottomSheet>
  );
}

function RecipesSheet(props: SheetBase & { recipes: Recipe[]; onBuild: (ids: Uuid[]) => void }) {
  const [chosen, setChosen] = useState<ReadonlySet<Uuid>>(new Set());
  const [missing, setMissing] = useState(false);

  return (
    <BottomSheet open title={tGrocery('food.grocery.fromRecipe')} onClose={props.onClose}>
      {props.recipes.map((recipe) => (
        <Checkbox
          key={recipe.id}
          label={recipe.name}
          checked={chosen.has(recipe.id)}
          onChange={(on) => {
            const next = new Set(chosen);
            if (on) next.add(recipe.id);
            else next.delete(recipe.id);
            setChosen(next);
          }}
        />
      ))}
      {missing && chosen.size === 0 ? <ErrorCaption text={tPlan('food.plan.choiceNeeded')} /> : null}
      {props.error ? <StatusBanner tone="error" message={props.error} /> : null}
      <Button
        label={t('action.continue')}
        disabled={props.busy}
        onPress={() => {
          setMissing(chosen.size === 0);
          // In the list's order, so the same choice is the same payload.
          if (chosen.size > 0) props.onBuild(props.recipes.filter((r) => chosen.has(r.id)).map((r) => r.id));
        }}
      />
      <Button variant="secondary" label={t('action.cancel')} onPress={props.onClose} />
    </BottomSheet>
  );
}
