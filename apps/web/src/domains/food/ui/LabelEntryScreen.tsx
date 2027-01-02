// SCR-012 Label entry (F-014; F-032 copy, F-033 replace; screens.md): the label's energy value, unit, basis and
// preparation state, and the portion; the portion energy is shown at once (BR-007) and saved unrounded (BR-006, BR-009)
// on the journal date (D-306). No unit, basis or measure is preselected (D-301, D-304); the preparation state defaults
// to "not stated on label" (D-305). The four modes share one form: new, edit (C-FO-02), copy (C-FO-12, D-340) and
// replace an energy-only entry (C-FO-05, BR-013).
import { useEffect, useRef, useState, type ComponentType, type ReactElement } from 'react';
import { portionMacros, stepPortion } from '@reps/app-core/food-picked';
import { t, type MessageKey } from '@reps/i18n';
import {
  afterDialogClosed,
  BackControl,
  Button,
  Checkbox,
  ChoiceGroup,
  ConflictPanel,
  Icon,
  LoadingState,
  NumberField,
  readFailureText,
  SaveStatus,
  TextField,
  useToast,
} from '../../../ui-kit/index.ts';
import type { OperationId, Uuid } from '@reps/shared/ids';
import { parseCivilDate, type CivilDate } from '@reps/shared/time';
import {
  BASIS_MEASURE,
  type CatalogProduct,
  catalogDraft,
  nutrientsOnBasis,
  computePortionEnergy,
  draftFromEntry,
  type FoodEntry,
  type FoodField,
  type LabelEntryDraft,
  type LabelEntryInput,
  macrosOnBasis,
  NUTRIENT_KEYS,
  type NutrientKey,
  type PortionMeasure,
  prefillCopy,
  type PreparationState,
  readDecimal,
  validateFoodEntryInput,
} from '@reps/domain-food/model';
import {
  BASIS_KEY,
  elapsedSince,
  energyText,
  MEASURE_KEY,
  portionMessage,
  PREP_KEY,
  shortDate,
  UNIT_KEY,
  valueMessage,
  type FoodContext,
  UNITS,
  BASES,
} from './shared.ts';
import { PickedFood } from './PickedFood.tsx';
import { ProductFacts } from './ProductFacts.tsx';
import { NutriScoreBadge } from './CatalogSearch.tsx';
import { EnergyOnlyScreen } from './EnergyOnlyScreen.tsx';
import { ScanFallbackSheet } from './ScanFallbackSheet.tsx';
import type { NutrientFieldsProps } from './NutrientFields.tsx';
import { pendingKey } from '@reps/backend';
import { tSlot } from '@reps/i18n/w4food';
import { tFoodMarks } from '@reps/i18n/food-marks';
import { entryDetails, entryTime, type EntryDetailsDraft } from '@reps/domain-food/model';
import type { EntryDetailsFieldsProps } from './EntryDetailsFields.tsx';
import { focusField, useFormLeave } from './form-leave.tsx';
import { useSave } from './use-save.ts';
import './food.css';

export type LabelEntryMode =
  | { kind: 'new'; date: CivilDate | null }
  | { kind: 'edit'; entryId: Uuid }
  | { kind: 'copy'; sourceId: Uuid; date?: CivilDate | null }
  | { kind: 'replace'; sourceId: Uuid; date: CivilDate | null };

export interface LabelEntryScreenProps extends FoodContext {
  /** The add screen's tab named by the URL, so Back returns to it; absent, the screen holds its own. */
  tab?: string | null;
  onTab?: (tab: string) => void;
  mode: LabelEntryMode;
  /** The optional nutrient fields (F-094), passed only when the feature is enabled (ADR-015). */
  NutrientsSlot?: ComponentType<NutrientFieldsProps> | undefined;
  /** The meal and time fields (Task 204), passed only when enabled. */
  DetailsSlot?: ComponentType<EntryDetailsFieldsProps> | undefined;
  /** The meal a new entry was started from (F-038); changeable before saving. */
  mealSlotId?: Uuid | null;
  /** A catalog product a new entry starts from (Tasks 251, 254): filled in, checked and saved by the person. */
  product?: CatalogProduct;
  /**
   * Set when `product` came from a scan: it can be rejected (UI-145), and this opens the search by name. It gets the day
   * and the meal the form holds then.
   */
  onSearchName?: (draft: { date?: CivilDate; meal?: Uuid }) => void;
  /** The search and recent tabs of a new entry (Task 263, F-102); passed only when enabled (ADR-015). */
  SearchTab?: ComponentType<{ onPick(product: CatalogProduct): void }> | undefined;
  /** `date` and `meal` are those of this screen, so the copy keeps them. */
  RecentTab?: ComponentType<{ date: CivilDate | null; meal: Uuid | null }> | undefined;
  /** The favourite and own-food tabs of a new entry (F-008, F-099); passed only when enabled. */
  FavoriteTab?: ComponentType<MyTabProps> | undefined;
  OwnTab?: ComponentType<MyTabProps> | undefined;
}

export type MyTabProps = { date: CivilDate | null; meal: Uuid | null; onPick(product: CatalogProduct): void };

type AddTab = 'search' | 'recent' | 'favorite' | 'own' | 'manual';

const PREPS: ReadonlyArray<PreparationState> = ['not_stated', 'as_sold', 'prepared'];
const MEASURES: ReadonlyArray<PortionMeasure> = ['g', 'mL', 'serving'];

const TITLE: Record<LabelEntryMode['kind'], MessageKey> = {
  new: 'food.form.title.new',
  edit: 'food.form.title.edit',
  copy: 'food.form.title.copy',
  replace: 'food.form.title.new',
};

function emptyDraft(date: CivilDate, zone: string): LabelEntryDraft {
  return {
    route: 'manual',
    foodName: '',
    labelEnergyValue: '',
    energyUnit: 'kcal',
    basis: null,
    preparationState: 'not_stated',
    weighedPrepared: false,
    portionQuantity: '',
    portionMeasure: null,
    journalDate: date,
    entryZone: zone,
    copiedFrom: null,
  };
}

type Source =
  | { kind: 'none' }
  | { kind: 'loading' }
  | { kind: 'missing' }
  | { kind: 'error'; error: { readonly kind: string } }
  | { kind: 'ready'; entry: FoodEntry };

const isNutrient = (field: FoodField): field is NutrientKey => (NUTRIENT_KEYS as ReadonlyArray<string>).includes(field);

/** Field → message for the problems of the current draft (screens.md SCR-012 Validation). */
function problemsOf(draft: LabelEntryDraft): Partial<Record<FoodField, MessageKey>> {
  const checked = validateFoodEntryInput(draft);
  if (checked.ok) return {};
  const out: Partial<Record<FoodField, MessageKey>> = {};
  for (const problem of checked.error) {
    if (out[problem.field]) continue;
    out[problem.field] =
      problem.field === 'labelEnergyValue'
        ? valueMessage(draft.labelEnergyValue)
        : problem.field === 'portionQuantity'
          ? portionMessage(draft.portionQuantity, problem.code, draft.basis)
          : problem.field === 'energyUnit'
            ? 'food.form.unitRequired'
            : problem.field === 'basis'
              ? 'food.form.basisRequired'
              : problem.field === 'preparationState'
                ? 'food.form.needPrepared'
                : isNutrient(problem.field)
                  ? 'food.nutrient.invalid'
                  : 'error.generic';
  }
  return out;
}

// The basis comes first: a new form has none (D-301), and the blocked Save names and focuses it (UIAC-SCR012-02).
const ORDER: ReadonlyArray<FoodField> = [
  'basis',
  'labelEnergyValue',
  'energyUnit',
  'preparationState',
  'portionQuantity',
  'journalDate',
  'entryZone',
  ...NUTRIENT_KEYS,
];

export function LabelEntryScreen(props: LabelEntryScreenProps): ReactElement {
  const { data, accountId, nav, mode, today, zone, online } = props;
  const toast = useToast();
  // The form's opening time on the device (AC-F014-07), taken once after mount.
  const openedAt = useRef(0);
  useEffect(() => {
    openedAt.current = performance.now();
  }, []);
  const initialDate = (mode.kind === 'edit' ? null : mode.date) ?? today;
  // Without the nutrient fields (F-094) a product's values are not carried along unseen.
  const shownNutrients = (from: LabelEntryDraft): LabelEntryDraft => {
    if (props.NutrientsSlot) return from;
    return { ...from, nutrients: {} };
  };
  // The catalog product the form is filled from: given by the route, or picked in the search tab.
  const [product, setProduct] = useState(props.product);
  const [mealLabel, setMealLabel] = useState<string | null>(null);
  const [rejecting, setRejecting] = useState(false);
  const [ownTab, setOwnTab] = useState<string>('recent');
  const tabs: ReadonlyArray<AddTab> =
    mode.kind === 'new' && !props.product && (props.SearchTab || props.RecentTab || props.FavoriteTab || props.OwnTab)
      ? [
          ...(props.SearchTab ? (['search'] as const) : []),
          ...(props.RecentTab ? (['recent'] as const) : []),
          ...(props.FavoriteTab ? (['favorite'] as const) : []),
          ...(props.OwnTab ? (['own'] as const) : []),
          'manual',
        ]
      : [];
  const tab: AddTab = tabs.find((value) => value === (props.tab ?? ownTab)) ?? 'manual';
  const setTab = (next: AddTab) => {
    setOwnTab(next);
    props.onTab?.(next);
  };
  const [draft, setDraft] = useState<LabelEntryDraft>(() =>
    product ? shownNutrients(catalogDraft(product, initialDate, zone)) : emptyDraft(initialDate, zone),
  );
  const [details, setDetails] = useState<EntryDetailsDraft>({ mealSlotId: props.mealSlotId ?? null, time: '' });
  const [timeError, setTimeError] = useState<string>();
  const [source, setSource] = useState<Source>(mode.kind === 'new' ? { kind: 'none' } : { kind: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [copiedFromDate, setCopiedFromDate] = useState<CivilDate | null>(null);
  const [sourceDeleted, setSourceDeleted] = useState(false);
  const [touched, setTouched] = useState<ReadonlySet<FoodField>>(new Set());
  const [showAll, setShowAll] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [blockedNotice, setBlockedNotice] = useState<MessageKey | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const fieldRefs = useRef<Partial<Record<FoodField, HTMLDivElement | null>>>({});

  const sourceId = mode.kind === 'edit' ? mode.entryId : mode.kind === 'new' ? null : mode.sourceId;

  useEffect(() => {
    document.title = `${t(TITLE[mode.kind])} · ${t('shell.wordmark')}`;
  }, [mode.kind]);

  useEffect(() => {
    if (sourceId === null) return;
    let live = true;
    void data.getFoodEntry({ entryId: sourceId, accountId }).then((found) => {
      if (!live) return;
      if (!found.ok) {
        setSource(found.error.kind === 'not_found' ? { kind: 'missing' } : { kind: 'error', error: found.error });
        return;
      }
      const entry = found.value;
      setSource({ kind: 'ready', entry });
      if (mode.kind !== 'copy') setDetails({ mealSlotId: entry.mealSlotId ?? null, time: entryTime(entry) });
      if (mode.kind === 'edit') setDraft(draftFromEntry(entry));
      if (mode.kind === 'copy') {
        // The add screen's recent tab copies to its own date; elsewhere the copy is dated today (D-340).
        const copy = prefillCopy(entry, initialDate);
        // BR-014 exception: a deleted source keeps the copied values and clears the link (T-125).
        const deleted = entry.deletedAt !== null;
        setSourceDeleted(deleted);
        setCopiedFromDate(copy.copiedFromDate);
        setDraft({ ...copy.draft, entryZone: zone, copiedFrom: deleted ? null : copy.draft.copiedFrom });
      }
      if (mode.kind === 'replace' && mode.date === null) setDraft((d) => ({ ...d, journalDate: entry.journalDate }));
    });
    return () => {
      live = false;
    };
    // The source is read once per screen (the mode does not change while mounted).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, sourceId, attempt]);

  // Lets the move after a save through the route guard; set below, once the guard exists.
  const releaseLeave = useRef<() => void>(() => undefined);
  const cycle = useSave<FoodEntry>((saved) => {
    setDirty(false);
    releaseLeave.current();
    nav.go(nav.day(saved.journalDate), { replace: true });
    // After the route change, so the toast is not dismissed by it (CMP-015 dismisses on route change).
    setTimeout(() => toast.show({ tone: 'ok', text: t('food.saved') }), 0);
  });

  const problems = problemsOf(draft);
  const firstProblem = ORDER.find((field) => problems[field]);
  const shown = (field: FoodField): string | undefined => {
    const key = problems[field];
    return key && (showAll || touched.has(field)) ? t(key) : undefined;
  };
  const touch = (field: FoodField) => setTouched((prev) => new Set(prev).add(field));
  const update = (next: Partial<LabelEntryDraft>) => {
    setDirty(true);
    setBlockedNotice(null);
    setDraft((d) => ({ ...d, ...next }));
  };

  // The scanned product is the wrong one: the values it filled and the person left alone go; what the person typed, the
  // portion, the date, the meal and the time stay.
  const dropProduct = () => {
    const filled = product ? shownNutrients(catalogDraft(product, initialDate, zone)) : null;
    setRejecting(false);
    setProduct(undefined);
    setDraft((d) => {
      const empty = emptyDraft(initialDate, zone);
      const own = <K extends keyof LabelEntryDraft>(key: K) => (filled && d[key] === filled[key] ? empty[key] : d[key]);
      const nutrients = Object.entries(d.nutrients ?? {}).filter(
        ([key, value]) => value !== filled?.nutrients?.[key as NutrientKey],
      );
      return {
        ...empty,
        foodName: own('foodName'),
        labelEnergyValue: own('labelEnergyValue'),
        energyUnit: own('energyUnit'),
        basis: own('basis'),
        preparationState: own('preparationState'),
        weighedPrepared: own('weighedPrepared'),
        journalDate: d.journalDate,
        portionQuantity: d.portionQuantity,
        portionMeasure: d.portionMeasure,
        ...(nutrients.length ? { nutrients: Object.fromEntries(nutrients) } : {}),
      };
    });
    setTouched(new Set());
    setShowAll(false);
    setBlockedNotice(null);
    // The control that had the focus is gone: the heading takes it, once the dialog has closed.
    afterDialogClosed(() => headingRef.current?.focus());
  };

  const energy = computePortionEnergy({
    labelEnergyValue: readDecimal(draft.labelEnergyValue),
    basis: draft.basis,
    portionQuantity: readDecimal(draft.portionQuantity),
  });
  const measureOk =
    draft.basis === null || draft.portionMeasure === null || draft.portionMeasure === BASIS_MEASURE[draft.basis];
  const preview =
    energy.ok && draft.energyUnit !== null && measureOk && !problems.preparationState
      ? energyText(energy.value, draft.energyUnit)
      : null;

  const locked = cycle.locked || source.kind === 'loading';
  const editing = mode.kind === 'edit';
  const step = (direction: 1 | -1) => () =>
    update({ portionQuantity: stepPortion(draft.portionQuantity, draft.basis, direction) });
  // Edit draws the fields in cards (as drawn); the other modes keep the plain column.
  const group = editing ? 'card food__card' : 'food__plain';
  const chips = editing ? ({ appearance: 'chips' } as const) : {};

  // A catalog product chosen in a tab fills the form, which the person then checks and saves.
  const pick = (picked: CatalogProduct) => {
    setProduct(picked);
    setDraft((d) => ({ ...shownNutrients(catalogDraft(picked, initialDate, zone)), journalDate: d.journalDate }));
    setTouched(new Set());
    setShowAll(false);
    setBlockedNotice(null);
    setDirty(true);
    setTab('manual');
    // The picked result is gone: the heading takes the focus.
    headingRef.current?.focus();
  };
  // The search bar on top opens the search and puts the cursor in it.
  const searchRef = useRef<HTMLDivElement>(null);
  const toSearch = useRef(false);
  useEffect(() => {
    if (tab !== 'search' || !toSearch.current) return;
    toSearch.current = false;
    searchRef.current?.querySelector('input')?.focus();
  }, [tab]);
  const chosenDay = ((d) => (d.ok ? d.value : null))(parseCivilDate(draft.journalDate));

  const onSave = () => {
    if (!online) {
      // D-345: nothing is sent or stored; the values stay (AC-F017-08).
      setBlockedNotice('error.offlineWrite');
      return;
    }
    const elapsed = mode.kind === 'edit' ? {} : { elapsedMs: elapsedSince(openedAt.current) };
    const checked = validateFoodEntryInput(draft, elapsed);
    if (!checked.ok || checked.value.route === 'energy_only') return;
    const extra = entryDetails(details, {
      journalDate: checked.value.journalDate,
      zone: checked.value.entryZone,
      saved: (mode.kind === 'edit' || mode.kind === 'replace') && source.kind === 'ready' ? source.entry : null,
    });
    if (!extra.ok) return setTimeError(tSlot('food.entry.time.skipped'));
    const input: LabelEntryInput & typeof extra.value = { ...checked.value, ...extra.value };
    const opts = (operationId: OperationId) => ({ operationId, accountId });
    if (mode.kind === 'edit' && source.kind === 'ready') {
      const base = cycle.conflict?.revision ?? source.entry.revision;
      const revise = { entryId: source.entry.id, baseRevision: base, input };
      cycle.save((id) => data.reviseFoodEntry(revise, opts(id)), {
        key: pendingKey(accountId, 'food_revise_entry', source.entry.id),
        payload: revise,
      });
    } else if (mode.kind === 'replace' && source.kind === 'ready') {
      const base = cycle.conflict?.revision ?? source.entry.revision;
      const replace = { entryId: source.entry.id, baseRevision: base, input };
      cycle.save(
        async (id) => {
          const done = await data.replaceEnergyOnlyEntry(replace, opts(id));
          return done.ok ? { ok: true, value: done.value.replacement } : done;
        },
        { key: pendingKey(accountId, 'food_replace_energy_only', source.entry.id), payload: replace },
      );
    } else {
      cycle.save((id) => data.saveFoodEntry(input, opts(id)), {
        key: pendingKey(accountId, 'food_save_entry', 'new'),
        payload: input,
      });
    }
  };

  const onBlocked = () => {
    setShowAll(true);
    if (!firstProblem) return;
    setBlockedNotice(problems[firstProblem] ?? null);
    focusField(fieldRefs.current[firstProblem]);
  };

  const { back, dialogs, release } = useFormLeave({
    nav,
    journalDate: draft.journalDate,
    today,
    unconfirmed: cycle.state.kind === 'unconfirmed',
    dirty,
  });
  useEffect(() => {
    releaseLeave.current = release;
  }, [release]);

  const measure = draft.portionMeasure ?? (draft.basis ? BASIS_MEASURE[draft.basis] : null);
  const copiedMarker =
    mode.kind === 'copy' && copiedFromDate ? (
      <p className="food__marker">{t('food.form.copiedFrom', { date: shortDate(copiedFromDate, today) })}</p>
    ) : null;
  const blockedReason = firstProblem ? t(problems[firstProblem] ?? 'error.generic') : undefined;
  // No form without its source: saving an empty one would not be the edit, copy or replace that was asked.
  const sourceMissing = source.kind === 'missing' || source.kind === 'error';
  const detailsSlot =
    props.DetailsSlot && !sourceMissing ? (
      <props.DetailsSlot
        accountId={accountId}
        online={online}
        value={details}
        onChange={(next) => {
          if (locked) return;
          setDirty(true);
          setTimeError(undefined);
          setDetails(next);
        }}
        readOnly={locked}
        timeError={timeError}
        onMealLabel={setMealLabel}
      />
    ) : null;

  const nutrientsSlot = props.NutrientsSlot ? (
    <props.NutrientsSlot
      value={draft.nutrients ?? {}}
      onChange={(nutrients) => update({ nutrients })}
      errors={Object.fromEntries(NUTRIENT_KEYS.flatMap((key) => (problems[key] ? [[key, problems[key]]] : [])))}
      readOnly={locked}
    />
  ) : null;

  if (mode.kind === 'edit' && source.kind === 'ready' && source.entry.route === 'energy_only') {
    // An energy-only entry is edited in its own form (F-033; the label form has no whole-portion route).
    return <EnergyOnlyScreen {...props} date={null} entry={source.entry} />;
  }

  return (
    <div className={editing ? 'screen food food--form food--edit' : 'screen food food--form'}>
      <BackControl label={t('action.back')} onPress={back} />
      <div className="food__add-head">
        <h1 ref={headingRef} tabIndex={-1} className="screen__title">
          {t(TITLE[mode.kind])}
        </h1>
        {mode.kind === 'new' && mealLabel ? <span className="badge">{mealLabel}</span> : null}
      </div>
      {mode.kind === 'replace' && source.kind === 'ready' ? (
        <p className="food__notice">{t('food.form.replaces', { date: shortDate(source.entry.journalDate, today) })}</p>
      ) : null}
      {tabs.length > 0 && props.SearchTab && tab !== 'search' ? (
        <button
          type="button"
          className="food__searchbar"
          aria-disabled={locked || undefined}
          onClick={() => {
            if (locked) return;
            toSearch.current = true;
            setTab('search');
          }}
        >
          <Icon name="search" />
          {tFoodMarks('food.add.searchBar')}
        </button>
      ) : null}
      {tab === 'search' && props.SearchTab ? (
        <div ref={searchRef} className="food">
          <props.SearchTab onPick={pick} />
        </div>
      ) : null}
      {tabs.length > 0 ? (
        <div className="food__add-tabs">
          <ChoiceGroup
            legend={tFoodMarks('food.add.legend')}
            value={tab === 'search' ? null : tab}
            // The search is the bar above, not one of the tabs.
            options={tabs
              .filter((value) => value !== 'search')
              .map((value) => ({ value, label: tFoodMarks(`food.add.${value}`) }))}
            onChange={(next) => !locked && setTab(next)}
          />
        </div>
      ) : null}
      {tab === 'recent' && props.RecentTab ? (
        <section className="food__quick" aria-labelledby="add-quick">
          <h2 id="add-quick">{tFoodMarks('food.add.quick')}</h2>
          <props.RecentTab date={chosenDay} meal={details.mealSlotId} />
        </section>
      ) : null}
      {tab === 'favorite' && props.FavoriteTab ? (
        <props.FavoriteTab date={chosenDay} meal={details.mealSlotId} onPick={pick} />
      ) : null}
      {tab === 'own' && props.OwnTab ? <props.OwnTab date={chosenDay} meal={details.mealSlotId} onPick={pick} /> : null}
      {/* The meal follows the food in the form; the other tabs keep it under their content, which uses the chosen meal. */}
      {tab === 'manual' ? null : detailsSlot}
      {product && tab === 'manual' ? (
        <p className="food__notice">{[t('food.catalog.check'), t('food.catalog.attribution')].join(' ')}</p>
      ) : null}
      {__FEATURE_F_015__ && props.onSearchName && product && tab === 'manual' ? (
        <>
          <Button variant="text" locked={locked} onPress={() => setRejecting(true)}>
            {t('food.scan.fallback.reject')}
          </Button>
          <ScanFallbackSheet
            open={rejecting}
            reason="wrong_choice"
            onEnterLabel={dropProduct}
            onSearchName={() => {
              // The sheet gives its history entry back before the screen changes.
              setRejecting(false);
              const day = parseCivilDate(draft.journalDate);
              const meal = details.mealSlotId;
              afterDialogClosed(() =>
                props.onSearchName?.({ ...(day.ok ? { date: day.value } : {}), ...(meal ? { meal } : {}) }),
              );
            }}
            onCancel={() => setRejecting(false)}
            accountId={accountId}
          />
        </>
      ) : null}
      {__FEATURE_F_100__ && product && tab === 'manual' ? <NutriScoreBadge product={product} /> : null}
      {product && tab === 'manual' ? (
        <ProductFacts
          key={product.id}
          productId={product.id}
          name={product.name}
          facts={product.facts}
          onPortion={(portionQuantity) => !locked && update({ portionQuantity, portionMeasure: 'g' })}
        />
      ) : null}
      {sourceDeleted ? <p className="food__notice">{t('food.form.sourceDeleted')}</p> : null}
      {source.kind === 'missing' ? <p role="alert">{t('food.detail.missing')}</p> : null}
      {source.kind === 'error' ? (
        <div>
          <p role="alert">
            {source.error.kind === 'offline' ? t('food.day.offlineNotLoaded') : readFailureText(source.error)}
          </p>
          <Button
            variant="secondary"
            onPress={() => {
              setSource({ kind: 'loading' });
              setAttempt((n) => n + 1);
            }}
          >
            {t('action.retry')}
          </Button>
        </div>
      ) : null}
      {source.kind === 'loading' ? <LoadingState rows={4} /> : null}
      {cycle.conflict ? (
        <div>
          <ConflictPanel
            current={energyText(cycle.conflict.energyValue, cycle.conflict.energyUnit)}
            mine={preview ?? ''}
            onReapply={() => onSave()}
            onDrop={() => {
              if (cycle.conflict) {
                // Replace mode: the saved entry is energy-only, so dropping mine leaves an empty label form.
                setDraft(
                  mode.kind === 'replace'
                    ? emptyDraft(mode.date ?? cycle.conflict.journalDate, zone)
                    : draftFromEntry(cycle.conflict),
                );
                setDirty(false);
                setSource({ kind: 'ready', entry: cycle.conflict });
                setDetails({ mealSlotId: cycle.conflict.mealSlotId ?? null, time: entryTime(cycle.conflict) });
              }
              cycle.clearConflict();
            }}
          />
        </div>
      ) : null}
      {!editing && !sourceMissing && tab === 'manual' && (product || portionMacros(draft).length > 0) ? (
        <PickedFood
          draft={draft}
          measure={measure}
          energy={preview}
          locked={locked}
          meal={mode.kind === 'new' ? mealLabel : null}
          onPortion={(portionQuantity) => update({ portionQuantity })}
        />
      ) : null}
      {!sourceMissing && tab === 'manual' ? (
        <form
          className="food"
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
          }}
        >
          <div className={group}>
            <TextField
              label={t('food.form.name')}
              value={draft.foodName}
              readOnly={locked}
              onChange={(foodName) => update({ foodName })}
            />
            <div className="food__row">
              <div
                ref={(el) => {
                  fieldRefs.current.labelEnergyValue = el;
                }}
              >
                <NumberField
                  id="food-value"
                  label={t('food.form.value')}
                  value={draft.labelEnergyValue}
                  onChange={(labelEnergyValue) => !locked && update({ labelEnergyValue })}
                  onBlur={() => touch('labelEnergyValue')}
                  {...(shown('labelEnergyValue') ? { error: shown('labelEnergyValue') as string } : {})}
                />
              </div>
              <div
                ref={(el) => {
                  fieldRefs.current.energyUnit = el;
                }}
              >
                <ChoiceGroup
                  legend={t('food.form.unit')}
                  value={draft.energyUnit}
                  options={UNITS.map((u) => ({ value: u, label: t(UNIT_KEY[u]) }))}
                  onChange={(energyUnit) => !locked && update({ energyUnit })}
                  {...(shown('energyUnit') ? { error: shown('energyUnit') as string } : {})}
                />
              </div>
            </div>
            <div
              ref={(el) => {
                fieldRefs.current.basis = el;
              }}
            >
              <ChoiceGroup
                {...chips}
                legend={t('food.form.basis')}
                value={draft.basis}
                options={BASES.map((b) => ({ value: b, label: t(BASIS_KEY[b]) }))}
                onChange={(basis) => {
                  if (locked) return;
                  // The hidden macros belong to the basis of the product or of the entry the form started from.
                  const origin = product
                    ? catalogDraft(product, initialDate, zone)
                    : source.kind === 'ready'
                      ? draftFromEntry(source.entry)
                      : null;
                  update({
                    basis,
                    ...(origin ? { macros: macrosOnBasis(origin, basis) } : {}),
                    ...(origin && product ? { nutrients: nutrientsOnBasis(origin, basis, draft.nutrients) } : {}),
                  });
                }}
                {...(shown('basis') ? { error: shown('basis') as string } : {})}
              />
            </div>
            <div
              ref={(el) => {
                fieldRefs.current.preparationState = el;
              }}
            >
              <ChoiceGroup
                {...chips}
                legend={t('food.form.prep')}
                value={draft.preparationState}
                options={PREPS.map((p) => ({ value: p, label: t(PREP_KEY[p]) }))}
                onChange={(preparationState) =>
                  !locked &&
                  update({ preparationState, weighedPrepared: preparationState === 'as_sold' && draft.weighedPrepared })
                }
              />
              {copiedMarker}
            </div>
          </div>
          <div className={group}>
            <div
              className="food__row"
              ref={(el) => {
                fieldRefs.current.portionQuantity = el;
              }}
            >
              <NumberField
                id="food-portion"
                label={t('food.form.portion')}
                value={draft.portionQuantity}
                hint={t('food.form.sameState')}
                onChange={(portionQuantity) => !locked && update({ portionQuantity })}
                onBlur={() => touch('portionQuantity')}
                {...(shown('portionQuantity') ? { error: shown('portionQuantity') as string } : {})}
              />
              <ChoiceGroup
                legend={t('food.form.measure')}
                value={measure}
                options={MEASURES.map((m) => ({ value: m, label: t(MEASURE_KEY[m]) }))}
                onChange={(portionMeasure) => !locked && update({ portionMeasure })}
              />
            </div>
            {copiedMarker}
            {draft.preparationState === 'as_sold' ? (
              <Checkbox
                label={t('food.form.weighedPrepared')}
                checked={draft.weighedPrepared}
                onChange={(weighedPrepared) => !locked && update({ weighedPrepared })}
                {...(problems.preparationState ? { error: t(problems.preparationState) } : {})}
              />
            ) : null}
            {editing ? (
              <>
                <div className="food__stepper">
                  <Button
                    variant="secondary"
                    locked={locked}
                    accessibleName={t('food.portion.less')}
                    onPress={step(-1)}
                  >
                    <Icon name="minus" />
                  </Button>
                  <Button variant="secondary" locked={locked} accessibleName={t('food.portion.more')} onPress={step(1)}>
                    <Icon name="plus" />
                  </Button>
                </div>
                {portionMacros(draft).length > 0 ? (
                  <ul className="food__pills">
                    {portionMacros(draft).map((line) => (
                      <li key={line}>{line}</li>
                    ))}
                  </ul>
                ) : null}
                {nutrientsSlot}
              </>
            ) : null}
          </div>
          <div className="food__preview">
            {editing ? <Icon name="flame" size={24} /> : null}
            <span id="food-preview-label">{t('food.form.preview')}</span>
            {editing ? <span className="food__preview-note">{tFoodMarks('food.form.auto')}</span> : null}
            <output
              htmlFor="food-value food-portion"
              aria-labelledby="food-preview-label"
              aria-live="polite"
              className="food__energy"
            >
              {preview ?? t('food.form.previewEmpty')}
            </output>
          </div>
          <div className={editing ? 'card food__card food__when' : 'food__plain'}>
            {detailsSlot}
            {editing ? null : nutrientsSlot}
            <div
              className="food__date"
              ref={(el) => {
                fieldRefs.current.journalDate = el;
              }}
            >
              <TextField
                label={t('food.form.date')}
                type="date"
                value={draft.journalDate}
                readOnly={locked}
                onChange={(journalDate) => update({ journalDate })}
                {...(shown('journalDate') ? { error: shown('journalDate') as string } : {})}
              />
            </div>
          </div>
          <SaveStatus state={cycle.state} />
          {/* A blocked press announces the problem (AC-F014-02); the field shows it, so this copy is not drawn twice. */}
          {blockedNotice ? (
            <p
              role="alert"
              className={firstProblem && blockedNotice === problems[firstProblem] ? 'visually-hidden' : 'field__error'}
            >
              {t(blockedNotice)}
            </p>
          ) : null}
          {/* With the field errors on show, the reason under the button would repeat one of them. */}
          <div className={showAll && firstProblem ? 'food__submit food__submit--errors' : 'food__submit'}>
            <Button
              variant={cycle.conflict ? 'secondary' : 'primary'}
              busy={cycle.state.kind === 'saving'}
              onPress={onSave}
              onBlockedPress={onBlocked}
              {...(blockedReason !== undefined
                ? { blockedReason }
                : cycle.locked
                  ? { blockedReason: t('state.unconfirmed') }
                  : {})}
            >
              {mode.kind === 'edit'
                ? t('action.saveChanges')
                : mealLabel
                  ? t('food.form.saveTo', { meal: mealLabel })
                  : t('food.form.save')}
            </Button>
          </div>
        </form>
      ) : null}
      {dialogs}
    </div>
  );
}
