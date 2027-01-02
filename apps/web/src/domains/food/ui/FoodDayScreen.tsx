// SCR-011 Food day (F-017; screens.md): the client's entries of one journal date with the logged-energy total per unit
// ("coverage not confirmed", D-308; no combined kcal+kJ figure, D-302), delete with Undo until leaving (D-342), and the
// add menu. The totals come from the server's owner-only view over unrounded values (BR-012, D-409) and are rounded
// once for display (BR-006). Offline: the loaded day stays (also on a revisit, G-028), writes show the offline message (F-017 E2, D-345).
import {
  useCallback,
  useEffect,
  useId,
  useState,
  type ComponentType,
  type ReactElement,
  useRef,
  type RefObject,
} from 'react';
import { t } from '@reps/i18n';
import { tSlot } from '@reps/i18n/w4food';
import { pendingKey, runWithPending } from '@reps/backend';
import { readCache } from '../../../platform/read-cache/index.ts';
import {
  Icon,
  Button,
  ConfirmDialog,
  DateStepper,
  EmptyState,
  ListRow,
  LoadingState,
  MenuButton,
  readFailureText,
  StatusTag,
  useToast,
  useFocusAfterRemoval,
  ReadError,
  HeroImage,
} from '../../../ui-kit/index.ts';
import { parseCivilDate, type CivilDate } from '@reps/shared/time';
import { dayTotalLines } from '@reps/app-core/food';
import { type DayTotals, type EnergyUnit, entryTime, type FoodEntry } from '@reps/domain-food/model';
import type { FoodDay } from '@reps/domain-food/data';
import type { MealSlot } from '@reps/domain-food';
import type { MealMovePanelProps } from './MealMovePanel.tsx';
import type { DayReviewToggleProps } from './DayReview.tsx';
import { useLongPress } from './use-long-press.ts';
import { MacroTotals } from './MacroTotalsLazy.tsx';
import { commandMessage, energyText, entryName, portionText, type FoodContext } from './shared.ts';
import './food.css';

export interface FoodDayScreenProps extends FoodContext {
  date: CivilDate;
  /** The add-menu items of the enabled features (CMP-104 reads no flag, RV3-025). */
  addItems: ReadonlyArray<'search' | 'scan' | 'label' | 'energyOnly'>;
  /** Copy (F-032) is offered only when enabled. */
  canCopy: boolean;
  /**
   * The water section (F-091) and the fasting section (F-092), passed only when the feature is enabled so a disabled
   * build carries no code for them (ADR-015, T-201).
   */
  WaterSlot?: ComponentType<FoodContext & { date: CivilDate }> | undefined;
  FastingSlot?: ComponentType<FoodContext> | undefined;
  /**
   * Goal progress (F-093), nutrient totals (F-094) and target progress (F-095), each passed only when its feature is
   * enabled. `reloadKey` changes after each write so a slot reads again.
   */
  GoalSlot?: ComponentType<FoodContext & { date: CivilDate; totals: DayTotals | null; reloadKey: number }> | undefined;
  NutrientSlot?: ComponentType<FoodContext & { date: CivilDate; reloadKey: number }> | undefined;
  TargetSlot?: ComponentType<FoodContext & { date: CivilDate; reloadKey: number }> | undefined;
  /** Vitamins, minerals and the EFSA values of the day (Task 933), passed only when F-094 is enabled. */
  ReferenceSlot?:
    ComponentType<FoodContext & { date: CivilDate; entries: readonly FoodEntry[]; reloadKey: number }> | undefined;
  /**
   * The "Save as meal" action (Task 149), the suggestions card (F-031, Task 197) and the net-carbohydrate toggle
   * (Task 305), each passed only when its feature is enabled. `onChanged` makes the day read again.
   */
  SaveMealSlot?: ComponentType<FoodContext & { date: CivilDate }> | undefined;
  /** The long-term trends entry (F-125, Task 133), passed only when the feature is enabled. */
  TrendsSlot?: ComponentType | undefined;
  /** The weekly meal plan (F-109) and own foods (F-099) entries, each passed only when its feature is enabled. */
  PlanSlot?: ComponentType | undefined;
  OwnFoodsSlot?: ComponentType | undefined;
  ReportSlot?: ComponentType | undefined;
  AnalysisSlot?: ComponentType | undefined;
  /** The meal ideas entry (F-117, Task 315), passed only when the feature is enabled. */
  IdeasSlot?: ComponentType<FoodContext & { date: CivilDate }> | undefined;
  /** The share-as-image entry (F-137, Task 473), passed only when the feature is enabled. */
  ShareSlot?: ComponentType<{ date: CivilDate }> | undefined;
  SuggestionsSlot?: ComponentType<FoodContext & { date: CivilDate; reloadKey: number; onChanged(): void }> | undefined;
  NetCarbsSlot?: ComponentType<FoodContext & { date: CivilDate; entries: ReadonlyArray<FoodEntry> }> | undefined;
  /** The meal names and their rename form (Task 231), passed only when F-124 is enabled; entries show these labels. */
  MealsSlot?: ComponentType<FoodContext & { onSlots(slots: ReadonlyArray<MealSlot>): void }> | undefined;
  /** Each meal against its target (F-106, Task 210), passed only when the feature is enabled. */
  MealTargetSlot?:
    | ComponentType<
        FoodContext & {
          date: CivilDate;
          slots: ReadonlyArray<MealSlot>;
          entries: ReadonlyArray<FoodEntry>;
          reloadKey: number;
        }
      >
    | undefined;
  /** Moving an entry to another meal by long press or its menu (F-103, Task 204). */
  MoveSlot?: ComponentType<MealMovePanelProps> | undefined;
  /** Adding from a meal group (F-038, Task 204): one add link per meal, carrying the meal and the date. */
  addToMeal?: boolean;
  /** The reviewed mark of the day (F-039, Task 234), passed only when the feature is enabled (ADR-015). */
  ReviewSlot?: ComponentType<Omit<DayReviewToggleProps, 'reviews'>> | undefined;
}

/** CMP-100 DayTotals: nothing numeric for a day with no entries (AC-F017-05). */
export function DayTotalsLines({
  totals,
  shown,
}: {
  totals: DayTotals;
  /** Units whose figure a goal block already shows: these are not written again. */
  shown?: ReadonlySet<EnergyUnit>;
}): ReactElement | null {
  const [main, kj] = dayTotalLines(totals, shown);
  if (main === undefined) return null;
  return (
    <>
      <p className="food__totals">{main}</p>
      {kj === undefined ? null : <p className="food__totals">{kj}</p>}
    </>
  );
}

/** CMP-104 AddFoodMenu: a disclosure with the entry routes. */
export function AddFoodMenu(
  props: FoodContext & {
    date: CivilDate;
    items: FoodDayScreenProps['addItems'];
    /** Where the screen already has a main action, the button is secondary. */
    variant?: 'primary' | 'secondary' | undefined;
  },
) {
  const [open, setOpen] = useState(false);
  const listId = useId();
  const { nav, date, items } = props;
  return (
    <div className="food__add">
      <button
        type="button"
        className={props.variant === 'secondary' ? 'btn btn--secondary' : 'btn btn--primary'}
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen((o) => !o)}
      >
        <span className="btn__label">{t('journal.addFood')}</span>
      </button>
      {open ? (
        <ul id={listId} className="list food__add-list">
          {items.includes('search') ? (
            <li>
              <ListRow icon="search" to={nav.href(nav.search({ date }))} title={t('food.catalog.search.open')} />
            </li>
          ) : null}
          {items.includes('scan') ? (
            <li>
              <ListRow icon="barcode" to={nav.href(nav.scan({ date }))} title={t('food.scan.open')} />
            </li>
          ) : null}
          {items.includes('label') ? (
            <li>
              <ListRow icon="pencil" to={nav.href(nav.add({ date }))} title={t('food.add.label')} />
            </li>
          ) : null}
          {items.includes('energyOnly') ? (
            <li>
              <ListRow to={nav.href(nav.energy(date))} title={t('food.add.energyOnly')} />
            </li>
          ) : null}
        </ul>
      ) : null}
    </div>
  );
}

/** CMP-101 FoodEntryList (editable on SCR-011). */
function EntryRow(props: {
  entry: FoodEntry;
  ctx: FoodContext;
  canCopy: boolean;
  onDelete(entry: FoodEntry): void;
  onMove: (() => void) | undefined;
  children?: ReactElement | null;
}): ReactElement {
  const { entry, ctx, canCopy, onDelete, onMove } = props;
  const longPress = useLongPress(onMove);
  const name = entryName(entry);
  const portion = portionText(entry);
  const meta = [entryTime(entry), portion, energyText(entry.energyValue, entry.energyUnit)].filter(Boolean).join(' · ');
  const items = [
    { label: t('action.edit'), onSelect: () => ctx.nav.go(ctx.nav.edit(entry.id)) },
    ...(canCopy ? [{ label: t('food.entry.copy'), onSelect: () => ctx.nav.go(ctx.nav.add({ copy: entry.id })) }] : []),
    ...(onMove ? [{ label: tSlot('food.entry.slot.move'), onSelect: onMove }] : []),
    { label: t('action.delete'), tone: 'danger' as const, onSelect: () => onDelete(entry) },
  ];
  return (
    <li className="food__entry food__entry--logged" data-entry={entry.id}>
      <ListRow to={ctx.nav.href(ctx.nav.entry(entry.id))} title={name} meta={meta} linkProps={longPress} />
      {entry.route === 'energy_only' ? <StatusTag tone="neutral" text={t('food.entry.energyOnly')} /> : null}
      <MenuButton label={t('food.entry.menu', { name })} items={items} />
      {props.children}
    </li>
  );
}

const dayCacheKey = (date: CivilDate): string => `food-day:${date}`;

type Load =
  | { kind: 'loading' }
  | { kind: 'ready'; day: FoodDay }
  | { kind: 'error'; error: { readonly kind: string } }
  | { kind: 'offline' };

export function FoodDayScreen(props: FoodDayScreenProps): ReactElement {
  const { nav, date, today } = props;
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    document.title = `${t('food.day.title')} · ${t('shell.wordmark')}`;
  }, []);

  const go = (d: CivilDate) => nav.go(nav.day(d), { replace: true });

  return (
    <div className="screen food food--day">
      <div className="screen-header screen-header--stacked">
        <HeroImage art="mancare" variant="thumb" />
        <div className="screen-header__text">
          <p className="food__eyebrow">{t('food.day.eyebrow')}</p>
          <h1 ref={heading} tabIndex={-1} className="screen__title">
            {t('food.day.title')}
          </h1>
        </div>
      </div>
      <div className="food__stepper">
        <DateStepper
          mode="day"
          value={date}
          today={today}
          onChange={go}
          onPick={(raw) => {
            const picked = parseCivilDate(raw);
            if (picked.ok) go(picked.value);
          }}
          after={
            date !== today ? (
              <Button
                variant="secondary"
                onPress={() => {
                  go(today);
                  // "Azi" leaves with the step: focus goes to the heading, not to the page.
                  heading.current?.focus();
                }}
              >
                {t('date.today')}
              </Button>
            ) : null
          }
        />
      </div>
      {/* The stepper above stays mounted across dates, so it keeps focus and announces; the day below starts fresh. */}
      <DayBody key={date} {...props} heading={heading} />
    </div>
  );
}

function DayBody(props: FoodDayScreenProps & { heading: RefObject<HTMLHeadingElement | null> }): ReactElement {
  const { data, accountId, nav, date, online, heading } = props;
  const toast = useToast();
  const [load, setLoad] = useState<Load>({ kind: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [confirm, setConfirm] = useState<FoodEntry | null>(null);
  const [writeError, setWriteError] = useState<string | null>(null);
  const [slots, setSlots] = useState<ReadonlyArray<MealSlot>>([]);
  const [moving, setMoving] = useState<FoodEntry['id'] | null>(null);

  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  const watchRemoval = useFocusAfterRemoval();
  // A moved entry is drawn again under its new meal, which drops the focus: it returns to the row's menu.
  const movedEntry = useRef<FoodEntry['id'] | null>(null);
  useEffect(() => {
    const id = movedEntry.current;
    if (id === null || load.kind !== 'ready') return;
    movedEntry.current = null;
    if (document.activeElement === document.body) {
      document.querySelector<HTMLElement>(`[data-entry="${id}"] button`)?.focus();
    }
  }, [load]);
  useEffect(() => {
    let live = true;
    void data.getFoodDay({ date, accountId }).then((day) => {
      if (!live) return;
      if (day.ok) {
        readCache.set(accountId, dayCacheKey(date), day.value);
        setLoad({ kind: 'ready', day: day.value });
      }
      // The last loaded day stays visible offline (F-017 E2), also after leaving and revisiting it (G-028: the
      // session's in-memory copy); a day never loaded in this session says so.
      else if (day.error.kind === 'offline') {
        const cached = readCache.get<FoodDay>(accountId, dayCacheKey(date));
        setLoad((prev) =>
          prev.kind === 'ready' ? prev : cached ? { kind: 'ready', day: cached } : { kind: 'offline' },
        );
      } else setLoad({ kind: 'error', error: day.error });
    });
    return () => {
      live = false;
    };
  }, [data, accountId, date, attempt]);

  const undo = useCallback(
    async (deleted: FoodEntry) => {
      const input = { entryId: deleted.id, baseRevision: deleted.revision };
      const restored = await runWithPending(
        pendingKey(accountId, 'food_set_entry_deleted', deleted.id, 'undo'),
        input,
        (operationId) => data.undoDeleteFoodEntry(input, { operationId, accountId }),
      );
      if (!restored.ok) setWriteError(t(commandMessage(restored.error)));
      reload();
    },
    [data, accountId, reload],
  );

  const remove = async (entry: FoodEntry) => {
    watchRemoval(document.querySelector(`[data-entry="${entry.id}"]`), () => heading.current);
    setConfirm(null);
    setWriteError(null);
    const input = { entryId: entry.id, baseRevision: entry.revision };
    const deleted = await runWithPending(
      pendingKey(accountId, 'food_set_entry_deleted', entry.id, 'delete'),
      input,
      (operationId) => data.deleteFoodEntry(input, { operationId, accountId }),
    );
    if (!deleted.ok) {
      setWriteError(t(commandMessage(deleted.error)));
      return;
    }
    toast.show({
      tone: 'info',
      text: t('food.deleted'),
      action: { label: t('action.undoDelete'), onPress: () => void undo({ ...entry, ...deleted.value }) },
    });
    reload();
  };

  const entries = load.kind === 'ready' ? load.day.entries : [];
  const row = (entry: FoodEntry) => (
    <EntryRow
      key={entry.id}
      entry={entry}
      ctx={props}
      canCopy={props.canCopy}
      onDelete={(e) => {
        setWriteError(null);
        // Offline: refused before any request (D-345, UIAC-SCR011-05).
        if (!online) setWriteError(t('error.offlineWrite'));
        else setConfirm(e);
      }}
      onMove={props.MoveSlot && slots.length > 0 ? () => setMoving(entry.id) : undefined}
    >
      {props.MoveSlot && moving === entry.id ? (
        <props.MoveSlot
          {...props}
          entry={entry}
          slots={slots}
          onStale={reload}
          onClose={(moved) => {
            setMoving(null);
            if (!moved) return;
            movedEntry.current = entry.id;
            toast.show({ tone: 'ok', text: tSlot('food.meals.slotSaved') });
            reload();
          }}
        />
      ) : null}
    </EntryRow>
  );
  // Entries with no meal, or with one that is gone, come last.
  const unassigned = entries.filter((entry) => !slots.some((slot) => slot.id === entry.mealSlotId));
  // A meal is drawn when it has an entry, or when it offers its own ways to add (F-038).
  const meals = slots
    .map((slot) => ({ slot, logged: entries.filter((entry) => entry.mealSlotId === slot.id) }))
    .filter((meal) => props.addToMeal === true || meal.logged.length > 0);

  return (
    <>
      <div className="food__section">
        {/* With goals on, the goal block writes the totals, so the logged energy is shown once. */}
        {props.GoalSlot ? (
          <props.GoalSlot {...props} totals={load.kind === 'ready' ? load.day.totals : null} reloadKey={attempt} />
        ) : load.kind === 'ready' ? (
          <DayTotalsLines totals={load.day.totals} />
        ) : null}
        {entries.length > 0 ? <MacroTotals {...props} reloadKey={attempt} /> : null}
        {props.NetCarbsSlot && load.kind === 'ready' ? <props.NetCarbsSlot {...props} entries={entries} /> : null}
        {props.NutrientSlot && load.kind === 'ready' ? <props.NutrientSlot {...props} reloadKey={attempt} /> : null}
        {props.TargetSlot && load.kind === 'ready' ? <props.TargetSlot {...props} reloadKey={attempt} /> : null}
        {props.MealTargetSlot && load.kind === 'ready' && slots.length > 0 ? (
          <props.MealTargetSlot {...props} slots={slots} entries={entries} reloadKey={attempt} />
        ) : null}
        {props.ReferenceSlot && load.kind === 'ready' ? (
          <props.ReferenceSlot {...props} entries={entries} reloadKey={attempt} />
        ) : null}
      </div>
      <AddFoodMenu {...props} items={props.addItems} />
      {props.SuggestionsSlot ? <props.SuggestionsSlot {...props} reloadKey={attempt} onChanged={reload} /> : null}
      {writeError ? (
        <p role="alert" className="field__error">
          {writeError}
        </p>
      ) : null}
      {load.kind === 'loading' ? <LoadingState rows={3} /> : null}
      {load.kind === 'error' ? <ReadError text={readFailureText(load.error)} onRetry={reload} /> : null}
      {load.kind === 'offline' ? <EmptyState text={t('food.day.offlineNotLoaded')} /> : null}
      {load.kind === 'ready' && entries.length === 0 ? <EmptyState text={t('food.day.empty')} /> : null}
      {/* One card for the day's meals, a group each. */}
      {meals.length > 0 || unassigned.length > 0 ? (
        <div className="food__section">
          {meals.map(({ slot, logged }) => (
            <section key={slot.id} className="food__group" aria-label={slot.label}>
              <div className="food__meal">
                <h2 className="food__meal-name">{slot.label}</h2>
                {props.addToMeal ? (
                  <>
                    {props.addItems.includes('search') ? (
                      <a
                        className="btn btn--text btn--icon"
                        aria-label={t('food.catalog.search.forMeal', { slot: slot.label })}
                        href={nav.href(nav.search({ date, meal: slot.id }))}
                      >
                        <Icon name="search" />
                      </a>
                    ) : null}
                    {props.addItems.includes('scan') ? (
                      <a
                        className="btn btn--text btn--icon"
                        aria-label={t('food.scan.forMeal', { slot: slot.label })}
                        href={nav.href(nav.scan({ date, meal: slot.id }))}
                      >
                        <Icon name="barcode" />
                      </a>
                    ) : null}
                    <a
                      className="btn btn--text btn--icon"
                      aria-label={tSlot('food.entry.slot.add', { slot: slot.label })}
                      href={nav.href(nav.add({ date, meal: slot.id }))}
                    >
                      <Icon name="plus" />
                    </a>
                  </>
                ) : null}
              </div>
              {logged.length > 0 ? <ul className="food__list">{logged.map(row)}</ul> : null}
            </section>
          ))}
          {unassigned.length > 0 ? (
            <section className="food__group" aria-label={slots.length > 0 ? tSlot('food.meals.slotNone') : undefined}>
              {slots.length > 0 ? <h2 className="food__section-title">{tSlot('food.meals.slotNone')}</h2> : null}
              <ul className="food__list">{unassigned.map(row)}</ul>
            </section>
          ) : null}
        </div>
      ) : null}
      {props.ReviewSlot && load.kind === 'ready' ? (
        <props.ReviewSlot accountId={accountId} date={date} online={online} reloadKey={attempt} />
      ) : null}
      {props.WaterSlot ? <props.WaterSlot {...props} /> : null}
      {props.FastingSlot ? <props.FastingSlot {...props} /> : null}
      {props.MealsSlot ? <props.MealsSlot {...props} onSlots={setSlots} /> : null}
      {/* Ways to other screens close the day. */}
      <div className="list food__more">
        {props.SaveMealSlot && load.kind === 'ready' ? <props.SaveMealSlot {...props} /> : null}
        {props.IdeasSlot ? <props.IdeasSlot {...props} /> : null}
        {props.TrendsSlot ? <props.TrendsSlot /> : null}
        {props.PlanSlot ? <props.PlanSlot /> : null}
        {props.OwnFoodsSlot ? <props.OwnFoodsSlot /> : null}
        {props.ReportSlot ? <props.ReportSlot /> : null}
        {props.AnalysisSlot ? <props.AnalysisSlot /> : null}
        {props.ShareSlot && entries.length > 0 ? <props.ShareSlot date={date} /> : null}
      </div>
      <ConfirmDialog
        open={confirm !== null}
        title={t('food.delete.title')}
        confirmLabel={t('action.delete')}
        cancelLabel={t('action.cancel')}
        tone="danger"
        onConfirm={() => {
          if (confirm) void remove(confirm);
        }}
        onCancel={() => setConfirm(null)}
      />
    </>
  );
}
