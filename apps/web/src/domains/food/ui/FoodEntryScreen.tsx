// SCR-014 Food entry (F-006, F-017, F-032, F-033; screens.md): one saved entry with every stored input, its energy and
// its nutrients — "necunoscut" when not entered, never 0 (BR-008) — and the edit, copy, repeat, replace and delete
// actions. Repeat (Task 80, BR-049) opens the repeat dialog; the screen says how many entries it added.
// Delete keeps the screen in a deleted state with Undo until the client leaves (UI-D26, RV3-004, D-342).
import { useEffect, useRef, useState, type ComponentType, type ReactElement, type ReactNode } from 'react';
import { formatCivilDate, t, type MessageKey } from '@reps/i18n';
import { pendingKey, runWithPending } from '@reps/backend';
import {
  BackControl,
  Button,
  ConfirmDialog,
  LoadingState,
  readFailureText,
  StatusTag,
  useFocusWhenLost,
  HeroImage,
  Icon,
} from '../../../ui-kit/index.ts';
import { tFoodMarks } from '@reps/i18n/food-marks';
import type { Decimal } from '@reps/shared/decimal';
import type { Uuid } from '@reps/shared/ids';
import type { FoodEntry } from '@reps/domain-food/model';
import type { FoodReference } from '@reps/domain-food';
import { RepeatEntryDialog } from './RepeatEntryDialog.tsx';
import {
  BASIS_KEY,
  commandMessage,
  decimalText,
  energyText,
  entryName,
  instantText,
  portionText,
  PREP_KEY,
  ROUTE_KEY,
  shortDate,
  UNIT_KEY,
  type FoodContext,
} from './shared.ts';
import './food.css';

export interface FoodEntryScreenProps extends FoodContext {
  entryId: Uuid;
  /** The actions of the enabled features (copy F-032, replace F-033). */
  canCopy: boolean;
  /** Repeat over several days (Task 80, BR-049): a copy to more than one date (BR-014), so it follows F-032. */
  canRepeat?: boolean;
  canReplace: boolean;
  /** The meal picker of the entry (F-103, Task 231), passed only when the feature is enabled. */
  MealSlot?:
    | ComponentType<
        FoodContext & { entry: FoodEntry; onEntry(entry: FoodEntry): void; onMealLabel?(label: string | null): void }
      >
    | undefined;
  /** The favourite star (Task 259, F-008) and the rating (Task 268, F-104) of a logged catalog food. */
  FavouriteSlot?: ComponentType<FoodContext & { reference: FoodReference; name: string }> | undefined;
  RatingSlot?: ComponentType<FoodContext & { reference: FoodReference }> | undefined;
  /** The measured servings of the own food the entry was made from (F-030); absent while it is off. */
  ServingsSlot?: ComponentType<FoodContext & { foodId: Uuid }> | undefined;
}

type Macros = ReadonlyArray<readonly [MessageKey, string]>;

/** CMP-107 NutrientList: null is "necunoscut" (BR-008). Values are grams per label basis as the client entered them. */
const macrosOfEntry = (entry: FoodEntry): Macros => {
  const text = (value: Decimal | null) =>
    value === null ? t('nutrient.unknown') : `${decimalText(value)} ${t('food.measure.g')}`;
  return [
    ['nutrient.protein', text(entry.proteinPerBasis)],
    ['nutrient.fat', text(entry.fatPerBasis)],
    ['nutrient.carbs', text(entry.carbohydratePerBasis)],
  ];
};

/** CMP-106 FoodEntryDetails: the drawn table, one stored input a row. */
function FoodEntryDetails({
  entry,
  copiedFrom,
  ctx,
}: {
  entry: FoodEntry;
  copiedFrom: FoodEntry | null;
  ctx: FoodContext;
}) {
  const label =
    entry.basis === 'whole_portion'
      ? `${decimalText(entry.labelEnergyValue)} ${t(UNIT_KEY[entry.energyUnit])}`
      : `${decimalText(entry.labelEnergyValue)} ${t(UNIT_KEY[entry.energyUnit])} ${t(BASIS_KEY[entry.basis])}`;
  const portion = portionText(entry);
  const rows: Array<readonly [MessageKey, ReactNode]> = [
    ...macrosOfEntry(entry),
    ['food.detail.labelValue', label],
    ...(entry.preparationState ? [['food.detail.state', t(PREP_KEY[entry.preparationState])] as const] : []),
    ...(portion ? [['food.detail.portion', portion] as const] : []),
    ['food.form.date', formatCivilDate(entry.journalDate, 'short')],
    ['food.detail.savedAt', instantText(entry.recordedAt, entry.entryZone)],
    ['food.detail.route', t(ROUTE_KEY[entry.route])],
    ...(copiedFrom
      ? [
          [
            'food.detail.copiedFrom',
            <a key="source" className="link" href={ctx.nav.href(ctx.nav.entry(copiedFrom.id))}>
              {shortDate(copiedFrom.journalDate, ctx.today)}
            </a>,
          ] as const,
        ]
      : []),
  ];
  return (
    <section className="card" aria-labelledby="food-entry-details">
      <h2 id="food-entry-details">{tFoodMarks('food.detail.nutrition')}</h2>
      <dl className="food__rows">
        {rows.map(([key, value]) => (
          <div key={key}>
            <dt>{t(key)}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

type Load =
  | { kind: 'loading' }
  | { kind: 'ready'; entry: FoodEntry }
  | { kind: 'missing' }
  | { kind: 'error'; error: { readonly kind: string } };

export function FoodEntryScreen(props: FoodEntryScreenProps): ReactElement {
  const { data, accountId, nav, entryId, today, online } = props;
  const [load, setLoad] = useState<Load>({ kind: 'loading' });
  const [copiedFrom, setCopiedFrom] = useState<FoodEntry | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [message, setMessage] = useState<MessageKey | null>(null);
  const [repeating, setRepeating] = useState(false);
  const [repeated, setRepeated] = useState<number | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [mealLabel, setMealLabel] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    void data.getFoodEntry({ entryId, accountId }).then(async (found) => {
      if (!live) return;
      if (!found.ok) {
        setLoad(found.error.kind === 'not_found' ? { kind: 'missing' } : { kind: 'error', error: found.error });
        return;
      }
      setLoad({ kind: 'ready', entry: found.value });
      // "Copiat din" only while the source is there (Partial state: a deleted source hides the row).
      const sourceId = found.value.copiedFrom;
      if (sourceId) {
        const source = await data.getFoodEntry({ entryId: sourceId, accountId });
        if (live && source.ok && source.value.deletedAt === null) setCopiedFrom(source.value);
      }
    });
    return () => {
      live = false;
    };
  }, [data, accountId, entryId, attempt]);

  const entry = load.kind === 'ready' ? load.entry : null;
  const loadError =
    load.kind !== 'error'
      ? null
      : load.error.kind === 'offline'
        ? t('food.day.offlineNotLoaded')
        : readFailureText(load.error);
  const title = entry ? entryName(entry) : (loadError ?? t('food.detail.missing'));
  useEffect(() => {
    document.title = `${title} · ${t('shell.wordmark')}`;
  }, [title]);

  // Delete and undo swap the actions under the focused control: the other action, else the heading, takes focus.
  const screen = useRef<HTMLDivElement>(null);
  useFocusWhenLost(
    entry ? entry.deletedAt !== null : null,
    () =>
      // One query per candidate: a selector list answers in document order, so the h1 would always win.
      screen.current?.querySelector<HTMLElement>('[role="status"] button') ?? screen.current?.querySelector('h1'),
  );

  // A second tap on Undo or Delete would send the old revision again and report a false conflict.
  const inFlight = useRef(false);
  const write = async (deleted: boolean) => {
    if (!entry || inFlight.current) return;
    setMessage(null);
    if (!online) {
      setMessage('error.offlineWrite');
      return;
    }
    const input = { entryId: entry.id, baseRevision: entry.revision };
    const key = pendingKey(accountId, 'food_set_entry_deleted', entry.id, deleted ? 'delete' : 'undo');
    inFlight.current = true;
    const result = await runWithPending(key, input, (operationId) => {
      const opts = { operationId, accountId };
      return deleted ? data.deleteFoodEntry(input, opts) : data.undoDeleteFoodEntry(input, opts);
    });
    inFlight.current = false;
    // Without a health consent the delete answers no record (ADR-044): the shown entry keeps its own values.
    if (result.ok) setLoad({ kind: 'ready', entry: { ...entry, ...result.value } });
    else setMessage(commandMessage(result.error));
  };

  const parent = nav.day(entry?.journalDate ?? today);
  const backButton = <BackControl label={t('action.back')} onPress={() => nav.back(parent)} />;

  if (load.kind === 'loading') {
    return (
      <div className="screen food">
        {backButton}
        <LoadingState rows={4} />
      </div>
    );
  }
  if (!entry) {
    return (
      <div className="screen food">
        {backButton}
        <h1 tabIndex={-1} className="screen__title">
          {loadError ?? t('food.detail.missing')}
        </h1>
        {load.kind === 'error' ? (
          <Button
            variant="secondary"
            onPress={() => {
              setLoad({ kind: 'loading' });
              setAttempt((n) => n + 1);
            }}
          >
            {t('action.retry')}
          </Button>
        ) : null}
        <a className="link" href={nav.href(nav.day(today))}>
          {t('food.day.title')}
        </a>
      </div>
    );
  }

  const deleted = entry.deletedAt !== null;
  const named = `${title} · ${energyText(entry.energyValue, entry.energyUnit)}`;
  const subtitle = [portionText(entry), deleted || !entry.mealSlotId ? null : mealLabel].filter(Boolean).join(' · ');
  const dayText = t('food.detail.goToDay', { date: shortDate(entry.journalDate, today) });
  return (
    <div ref={screen} className="screen food food--entry">
      {backButton}
      <div className="screen-header">
        <HeroImage art="detalii-intrare" variant="thumb" />
        <div className="screen-header__text">
          <span className="badge">{tFoodMarks('food.detail.overline')}</span>
          <p className="screen__title">{t('food.day.title')}</p>
        </div>
      </div>
      <div className="card food__entry-card">
        <div className="food__entry-top">
          <div>
            <h1 tabIndex={-1} className="food__entry-name">
              {title}
            </h1>
            {subtitle ? <p className="food__meta">{subtitle}</p> : null}
            {entry.route === 'energy_only' ? <StatusTag tone="neutral" text={t('food.entry.energyOnly')} /> : null}
          </div>
          <span className="food__entry-kcal">{energyText(entry.energyValue, entry.energyUnit)}</span>
        </div>
        <ul className="food__tiles">
          {macrosOfEntry(entry).map(([key, value]) => (
            <li key={key}>
              <span className="food__tile-label">{t(key)}</span>
              <span className="food__tile-value">{value}</span>
            </li>
          ))}
        </ul>
      </div>
      <div role="status">
        {deleted ? (
          <>
            <p>{t('food.detail.deleted')}</p>
            <div className="food__actions">
              <Button variant="secondary" onPress={() => void write(false)}>
                {t('action.undoDelete')}
              </Button>
              <a className="link" href={nav.href(nav.day(entry.journalDate))}>
                {dayText}
              </a>
            </div>
          </>
        ) : null}
      </div>
      <FoodEntryDetails entry={entry} copiedFrom={copiedFrom} ctx={props} />
      {message ? (
        <p role="alert" className="field__error">
          {t(message)}
        </p>
      ) : null}
      {deleted ? null : (
        <>
          <div className="food__actions food__actions--grid">
            <a className="btn btn--primary" href={nav.href(nav.edit(entry.id))}>
              <Icon name="pencil" />
              <span className="btn__label">{t('action.edit')}</span>
            </a>
            {props.canCopy ? (
              <a className="btn btn--secondary" href={nav.href(nav.add({ copy: entry.id }))}>
                <Icon name="copy" />
                <span className="btn__label">{t('food.entry.copy')}</span>
              </a>
            ) : null}
            {props.canRepeat ? (
              <Button
                variant="secondary"
                icon="calendar"
                onPress={() => {
                  setRepeated(null);
                  setRepeating(true);
                }}
              >
                {t('food.repeat.action')}
              </Button>
            ) : null}
            <Button
              variant="danger"
              icon="trash"
              onPress={() => (online ? setConfirm(true) : setMessage('error.offlineWrite'))}
            >
              {t('action.delete')}
            </Button>
          </div>
          <div className="food__entry-links">
            {props.canReplace && entry.route === 'energy_only' ? (
              <a className="link" href={nav.href(nav.add({ replace: entry.id, date: entry.journalDate }))}>
                {t('food.detail.replace')}
              </a>
            ) : null}
            <a className="link" href={nav.href(nav.day(entry.journalDate))}>
              <Icon name="calendar" />
              {dayText}
            </a>
          </div>
        </>
      )}
      {props.ServingsSlot && entry.personalFoodId && !deleted ? (
        <props.ServingsSlot {...props} foodId={entry.personalFoodId} />
      ) : null}
      {props.FavouriteSlot && entry.catalogProductId && !deleted ? (
        <props.FavouriteSlot
          key={entry.id}
          {...props}
          reference={{ catalogProductId: entry.catalogProductId }}
          name={title}
        />
      ) : null}
      {props.MealSlot && !deleted ? (
        <props.MealSlot
          {...props}
          entry={entry}
          onEntry={(next) => setLoad({ kind: 'ready', entry: next })}
          onMealLabel={setMealLabel}
        />
      ) : null}
      {props.RatingSlot && entry.catalogProductId && !deleted ? (
        <props.RatingSlot key={entry.id} {...props} reference={{ catalogProductId: entry.catalogProductId }} />
      ) : null}
      <p role="status">
        {repeated === null
          ? null
          : repeated === 1
            ? t('food.repeat.savedOne')
            : t('food.repeat.savedMany', { n: String(repeated) })}
      </p>
      {props.canRepeat && !deleted ? (
        <RepeatEntryDialog
          {...props}
          open={repeating}
          entry={entry}
          onClose={() => setRepeating(false)}
          onRepeated={(created) => {
            setRepeating(false);
            setRepeated(created.length);
          }}
        />
      ) : null}
      <ConfirmDialog
        open={confirm}
        title={t('food.delete.title')}
        body={named}
        confirmLabel={t('action.delete')}
        cancelLabel={t('action.cancel')}
        tone="danger"
        onConfirm={() => {
          setConfirm(false);
          void write(true);
        }}
        onCancel={() => setConfirm(false)}
      />
    </div>
  );
}
