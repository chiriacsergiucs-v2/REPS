// SCR-091 Grocery list (Tasks 167, 173; F-118; drawing UI-167): the owner's one list, ticked while shopping. An empty
// list is filled from this week's plan (draft or active), from diary days or from chosen recipes; a filled one is never
// rebuilt. One command runs at a time and every list control waits for it; an unconfirmed one is resent as it was, with
// its operation id (ADR-010), and the list shown is the answered or read one with the higher revision. Each line has a
// row menu that removes it after a question (audit S33). The dialogs and the menu are not drawn: they are the kit's over
// existing texts.
import { useCallback, useEffect, useId, useRef, useState, type ReactElement } from 'react';
import { t } from '@reps/i18n';
import { GROCERY_UNITS, groceryQuantityText, groceryUnitLabel } from '@reps/app-core/grocery';
import { tGrocery } from '@reps/i18n/food-grocery';
import { tPlan } from '@reps/i18n/food-plan';
import { pendingKey, runWithPending, type CommandError } from '@reps/backend';
import type {
  FoodGrocery,
  FoodPlans,
  FoodRecipes,
  GroceryBuild,
  GroceryError,
  GroceryItem,
  GroceryList,
  GrocerySave,
  GroceryUnit,
  MealPlan,
  Recipe,
} from '@reps/domain-food';
import { readDecimal, weekPlan, weekStartOf } from '@reps/domain-food/model';
import { compareDecimals, type Decimal } from '@reps/shared/decimal';
import type { OperationId, Uuid } from '@reps/shared/ids';
import { ok, type Result } from '@reps/shared/result';
import { parseCivilDate } from '@reps/shared/time';
import {
  BackControl,
  afterDialogClosed,
  Button,
  Checkbox,
  ChoiceGroup,
  ConfirmDialog,
  Dialog,
  focusFirstInvalid,
  LoadingState,
  MenuButton,
  NumberField,
  readFailureText,
  SaveStatus,
  TextField,
  useDocumentTitle,
  useFocusAfterRemoval,
  useLoad,
  ReadError,
} from '../../../ui-kit/index.ts';
import { baseCommandMessage, type FoodContext } from './shared.ts';
import { DiscardDialog } from './DiscardDialog.tsx';
import './food.css';

export interface GroceryScreenProps extends FoodContext {
  grocery: FoodGrocery;
  recipes: Pick<FoodRecipes, 'listRecipes'>;
  /** Passed only while F-109 is enabled: the plan source. */
  plans?: Pick<FoodPlans, 'listPlans'>;
}

type Loaded = { list: GroceryList | null; recipes: Recipe[]; plans: MealPlan[] };

/** One command as it was sent; kept while unconfirmed so a retry is the same intent. */
type Action = {
  /** A build from diary entries. */
  diary?: boolean;
  /** A build is read again; the answer of any other command already is the whole list. */
  reread?: boolean;
  key: string;
  input: unknown;
  send(operationId: OperationId): Promise<Result<GroceryList, CommandError<GroceryError>>>;
  /** Runs on the confirmed answer. */
  done?: (list: GroceryList) => void;
};

export function GroceryScreen(props: GroceryScreenProps): ReactElement {
  const { accountId, today, online, nav, grocery, recipes, plans } = props;
  const read = useCallback(async () => {
    const [list, made, planned] = await Promise.all([
      grocery.readList({ accountId }),
      recipes.listRecipes({ accountId }),
      plans ? plans.listPlans({ accountId }) : Promise.resolve(ok<MealPlan[]>([])),
    ]);
    if (!list.ok) return list;
    if (!made.ok) return made;
    if (!planned.ok) return planned;
    return ok({ list: list.value, recipes: made.value, plans: planned.value });
  }, [grocery, recipes, plans, accountId]);
  const [load, reload] = useLoad<Loaded, { readonly kind: string }>(read);
  const [answered, setAnswered] = useState<GroceryList | null>(null);
  const [held, setHeld] = useState<Action | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [said, setSaid] = useState('');
  // The names of the copied recipes the last build left out: they have no ingredient rows.
  const [skipped, setSkipped] = useState<string[]>([]);
  const [dialog, setDialog] = useState<'add' | 'diary' | 'recipes' | 'clear' | null>(null);
  const [removing, setRemoving] = useState<{ id: Uuid; name: string; row: Element | null } | null>(null);
  const inFlight = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  // Counts finished builds. The heading takes the focus after the render that closes the dialog: before it, the modal
  // still holds the focus, and the button that opened it is gone with the empty list.
  const [built, setBuilt] = useState(0);
  useEffect(() => {
    if (built > 0) heading.current?.focus();
  }, [built]);
  const watchRemoval = useFocusAfterRemoval();
  useDocumentTitle(tGrocery('food.grocery.title'));

  const data = load.status === 'ready' ? load.value : null;
  // A read that started before a command may answer after it: the higher revision wins.
  const list = answered && (data?.list?.revision ?? 0) < answered.revision ? answered : (data?.list ?? null);
  const items = list?.items ?? [];
  const locked = busy || held !== null;

  /** Opening or closing a dialog by hand drops the message of what came before. */
  const show = (next: typeof dialog) => {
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
      if (action.reread) reload();
      return;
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
    // A build over 100 rows names `items`, an added line `add` (audit N52). Only a build from the diary has a period
    // that can be shortened.
    if (failure.kind === 'invalid' && failure.code === 'too_many') {
      return setError(t(failure.field === 'items' && action.diary ? 'food.limit.period' : 'food.limit.rows'));
    }
    const key = baseCommandMessage(failure);
    setError(t(key ?? 'error.generic'));
  };

  const save = (target: string, input: GrocerySave, done?: () => void): void => {
    void run({
      key: pendingKey(accountId, 'food_save_grocery_list', target),
      input,
      send: (operationId) => grocery.saveList(input, { operationId, accountId }),
      ...(done ? { done } : {}),
    });
  };

  const build = (input: GroceryBuild, nothing: string, recipeIds: ReadonlyArray<Uuid | null> = []): void => {
    const left = (data?.recipes ?? []).filter((r) => r.ingredients.length === 0 && recipeIds.includes(r.id));
    setSkipped([]);
    void run({
      key: pendingKey(accountId, 'food_build_grocery_list'),
      input,
      diary: input.from !== undefined,
      reread: true,
      send: (operationId) => grocery.buildList(input, { operationId, accountId }),
      done: (built) => {
        setDialog(null);
        setSkipped(left.map((r) => r.name));
        if (built.items.length > 0) setBuilt((n) => n + 1);
        // Where only copied recipes were asked for, their notice says why the list is empty.
        else if (left.length === 0) setError(nothing);
      },
    });
  };

  const fromPlan = (): void => {
    const plan = weekPlan(data?.plans ?? [], weekStartOf(today));
    if (!plan) return setError(tPlan('food.plan.dayEmpty'));
    build(
      { planId: plan.id },
      tPlan('food.plan.dayEmpty'),
      plan.items.map((item) => item.recipeId),
    );
  };

  const check = (item: GroceryItem, checked: boolean, row: Element | null): void => {
    watchRemoval(row, () => heading.current);
    const input = { itemId: item.id, checked };
    void run({
      key: pendingKey(accountId, 'food_check_grocery_item', item.id),
      input,
      send: (operationId) => grocery.checkItem(input, { operationId, accountId }),
    });
  };

  const rows = (checked: boolean): ReactElement | null => {
    const shown = items.filter((item) => item.checked === checked);
    if (shown.length === 0) return null;
    const title = tGrocery(checked ? 'food.grocery.bought' : 'food.grocery.toBuy');
    return (
      <section className="card" aria-label={title}>
        <h2>{title}</h2>
        <ul className="food__list">
          {shown.map((item) => (
            <li key={item.id} className="food__grocery" data-item={item.id}>
              <Checkbox
                label={item.label ?? t('food.entry.unnamed')}
                hint={groceryQuantityText(item)}
                checked={item.checked}
                locked={locked}
                onChange={(on) => check(item, on, document.activeElement?.closest('li') ?? null)}
              />
              <MenuButton
                label={t('food.entry.menu', { name: item.label ?? t('food.entry.unnamed') })}
                locked={locked}
                items={[
                  {
                    label: t('action.delete'),
                    tone: 'danger',
                    onSelect: () =>
                      setRemoving({
                        id: item.id,
                        name: item.label ?? t('food.entry.unnamed'),
                        row: document.querySelector(`[data-item="${item.id}"]`),
                      }),
                  },
                ]}
              />
            </li>
          ))}
        </ul>
      </section>
    );
  };

  return (
    <div className="screen food">
      <BackControl label={t('action.back')} onPress={() => nav.back(nav.day(today))} />
      <h1 ref={heading} tabIndex={-1} className="screen__title">
        {tGrocery('food.grocery.title')}
      </h1>
      <p className="food__meta">{tGrocery('food.grocery.intro')}</p>
      {load.status === 'loading' ? <LoadingState rows={5} /> : null}
      {load.status === 'error' ? <ReadError text={readFailureText(load.error)} onRetry={reload} /> : null}
      {data ? (
        <>
          {items.length === 0 ? (
            <div className="food__actions">
              {plans ? (
                <Button variant="secondary" locked={locked} onPress={fromPlan}>
                  {tGrocery('food.grocery.fromPlan')}
                </Button>
              ) : null}
              <Button variant="secondary" locked={locked} onPress={() => show('diary')}>
                {tGrocery('food.grocery.fromDiary')}
              </Button>
              {data.recipes.length > 0 ? (
                <Button variant="secondary" locked={locked} onPress={() => show('recipes')}>
                  {tGrocery('food.grocery.fromRecipe')}
                </Button>
              ) : null}
            </div>
          ) : null}
          {rows(false)}
          {rows(true)}
          <SaveStatus
            state={
              busy ? { kind: 'saving' } : held ? { kind: 'unconfirmed', retry: () => void run(held) } : { kind: 'idle' }
            }
          />
          <p role="alert" className="field__error">
            {error ?? ''}
          </p>
          <p role="status" className="visually-hidden">
            {said}
          </p>
          <p role="status">
            {skipped.length > 0 ? tGrocery('food.grocery.notIncluded', { names: skipped.join(', ') }) : ''}
          </p>
          <Button variant="primary" locked={locked} onPress={() => show('add')}>
            {tGrocery('food.grocery.add')}
          </Button>
          {items.length > 0 ? (
            <Button variant="text" locked={locked} onPress={() => show('clear')}>
              {tGrocery('food.grocery.clear')}
            </Button>
          ) : null}
        </>
      ) : null}
      {dialog === 'add' ? (
        <AddItemDialog
          busy={busy}
          error={error}
          onClose={() => show(null)}
          onAdd={(line) =>
            save('add', { add: [line] }, () => {
              setDialog(null);
              setSaid(tPlan('food.plan.added', { item: line.label ?? t('food.entry.unnamed') }));
            })
          }
        />
      ) : null}
      {dialog === 'diary' ? (
        <DiaryDialog
          today={today}
          busy={busy}
          error={error}
          onClose={() => show(null)}
          onBuild={(range) => build(range, t('food.report.empty'))}
        />
      ) : null}
      {dialog === 'recipes' && data ? (
        <RecipesDialog
          recipes={data.recipes}
          busy={busy}
          error={error}
          onClose={() => show(null)}
          onBuild={(recipeIds) => build({ recipeIds }, t('error.generic'), recipeIds)}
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
          const { id, row } = removing;
          setRemoving(null);
          afterDialogClosed(() => {
            watchRemoval(row, () => heading.current);
            save(`remove:${id}`, { removeIds: [id] });
          });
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
          // Only the lines on screen are named, so one added elsewhere since stays.
          const removeIds = items.map((item) => item.id);
          setSkipped([]);
          afterDialogClosed(() => save('clear', { removeIds }, () => heading.current?.focus()));
        }}
        onCancel={() => show(null)}
      />
    </div>
  );
}

type DialogBase = { busy: boolean; error: string | null; onClose(): void };

type AddErrors = Partial<Record<'name' | 'quantity' | 'unit', string>>;

function AddItemDialog(
  props: DialogBase & { onAdd(line: NonNullable<GrocerySave['add']>[number]): void },
): ReactElement {
  const [name, setName] = useState('');
  const [quantity, setQuantity] = useState('');
  const [unit, setUnit] = useState<GroceryUnit | null>(null);
  const [errors, setErrors] = useState<AddErrors>({});
  const box = useRef<HTMLFormElement>(null);
  useEffect(() => focusFirstInvalid(box.current), [errors]);
  const formId = useId();
  const [asking, setAsking] = useState(false);
  const dirty = name !== '' || quantity !== '' || unit !== null;

  const submit = (): void => {
    const amount = readDecimal(quantity);
    const positive = amount !== null && compareDecimals(amount, '0' as Decimal) > 0;
    const found: AddErrors = {};
    if (name.trim() === '') found.name = t('food.savedMeal.nameRequired');
    if (!positive) found.quantity = t(amount === null ? 'form.number' : 'food.targets.invalid');
    if (unit === null) found.unit = tPlan('food.plan.choiceNeeded');
    setErrors(found);
    if (name.trim() === '' || !positive || unit === null) return;
    props.onAdd({ label: name.trim(), quantity: amount, unit });
  };

  return (
    <Dialog
      title={tGrocery('food.grocery.add')}
      open
      onClose={props.onClose}
      dirty={dirty}
      onDiscardRequest={() => setAsking(true)}
      footer={
        <Button variant="primary" busy={props.busy} type="submit" form={formId}>
          {tGrocery('food.grocery.add')}
        </Button>
      }
    >
      <form
        id={formId}
        ref={box}
        className="food__edit"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <TextField
          label={t('food.personal.name')}
          value={name}
          onChange={setName}
          maxLength={2000}
          {...(errors.name ? { error: errors.name } : {})}
        />
        <NumberField
          label={t('food.targets.amount')}
          value={quantity}
          onChange={setQuantity}
          {...(errors.quantity ? { error: errors.quantity } : {})}
        />
        <ChoiceGroup
          legend={t('food.form.unit')}
          value={unit}
          options={GROCERY_UNITS.map((value) => ({ value, label: groceryUnitLabel(value) }))}
          onChange={setUnit}
          {...(errors.unit ? { error: errors.unit } : {})}
        />
        <p role="alert" className="field__error">
          {props.error ?? ''}
        </p>
      </form>
      <DiscardDialog open={asking} onKeep={() => setAsking(false)} onDiscard={props.onClose} />
    </Dialog>
  );
}

function DiaryDialog(props: DialogBase & { today: string; onBuild(range: GroceryBuild): void }): ReactElement {
  const [from, setFrom] = useState<string>(props.today);
  const [to, setTo] = useState<string>(props.today);
  const [problem, setProblem] = useState<{ field: 'from' | 'to'; text: string } | null>(null);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => focusFirstInvalid(box.current), [problem]);

  const submit = (): void => {
    const a = parseCivilDate(from);
    const b = parseCivilDate(to);
    if (!a.ok || !b.ok) return setProblem({ field: a.ok ? 'to' : 'from', text: t('food.report.rangeMissing') });
    if (a.value > b.value) return setProblem({ field: 'to', text: t('food.report.rangeInvalid') });
    setProblem(null);
    props.onBuild({ from: a.value, to: b.value });
  };

  return (
    <Dialog
      title={tGrocery('food.grocery.fromDiary')}
      open
      onClose={props.onClose}
      footer={
        <Button variant="primary" busy={props.busy} onPress={submit}>
          {t('action.continue')}
        </Button>
      }
    >
      <div ref={box} className="food__edit">
        <TextField
          type="date"
          label={t('food.report.from')}
          value={from}
          onChange={setFrom}
          {...(problem?.field === 'from' ? { error: problem.text } : {})}
        />
        <TextField
          type="date"
          label={t('food.report.to')}
          value={to}
          onChange={setTo}
          {...(problem?.field === 'to' ? { error: problem.text } : {})}
        />
        <p role="alert" className="field__error">
          {props.error ?? ''}
        </p>
      </div>
    </Dialog>
  );
}

function RecipesDialog(props: DialogBase & { recipes: Recipe[]; onBuild(ids: Uuid[]): void }): ReactElement {
  const [chosen, setChosen] = useState<ReadonlySet<Uuid>>(new Set());
  const [missing, setMissing] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => focusFirstInvalid(box.current), [missing]);

  return (
    <Dialog
      title={tGrocery('food.grocery.fromRecipe')}
      open
      onClose={props.onClose}
      footer={
        <Button
          variant="primary"
          busy={props.busy}
          onPress={() => {
            setMissing(chosen.size === 0);
            // In the list's order, so the same choice is the same payload.
            if (chosen.size > 0) props.onBuild(props.recipes.filter((r) => chosen.has(r.id)).map((r) => r.id));
          }}
        >
          {t('action.continue')}
        </Button>
      }
    >
      <div ref={box} className="food__edit">
        {props.recipes.map((recipe, index) => (
          <Checkbox
            {...(index === 0 && missing ? { error: tPlan('food.plan.choiceNeeded') } : {})}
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
        <p role="alert" className="field__error">
          {props.error ?? ''}
        </p>
      </div>
    </Dialog>
  );
}
