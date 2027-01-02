// The native entry forms of the food domain (F-014 Label entry and energy computation; F-006 energy-only entry; web: SCR-012
// and SCR-014): the label's values and the eaten portion, with the portion's energy previewed from the same
// `computePortionEnergy` as the web (E = V × P × f, unrounded, BR-001, rounded once for display, BR-006). Save is
// enabled only on a valid draft (the same `validateFoodEntryInput`; the server repeats the checks, ADR-012). One
// operation id per intended save: an unconfirmed save locks the form and Retry resends the same id (BR-019); offline
// sends nothing and keeps the values (D-345, ADR-010).
// Task 745 adds the other modes of the same form, as the web's SCR-012 has them: edit (C-FO-02, an energy-only entry is
// edited in the energy form), copy (C-FO-12, D-340: today's date, the source's inputs, `copiedFrom`), replace an
// energy-only entry (C-FO-05, BR-013) and the optional nutrient fields (F-094). A stale revision shows the conflict choice.
import { portionMacros, stepPortion } from '@reps/app-core/food-picked';
import { t, type MessageKey } from '@reps/i18n';
import { tSlot } from '@reps/i18n/w4food';
import {
  BASIS_MEASURE,
  catalogDraft,
  nutrientsOnBasis,
  computePortionEnergy,
  draftFromEntry,
  macrosOnBasis,
  entryDetails,
  entryTime,
  foodData,
  NUTRIENT_KEYS,
  NUTRIENT_UNIT,
  prefillCopy,
  readDecimal,
  validateFoodEntryInput,
  type CatalogProduct,
  type EnergyOnlyDraft,
  type EntryDetailsDraft,
  type FoodEntry,
  type FoodField,
  type LabelEntryDraft,
  type NutrientKey,
  type PortionMeasure,
  type PreparationState,
} from '@reps/domain-food';
import type { OperationId, Uuid } from '@reps/shared/ids';
import { parseCivilDate, type CivilDate } from '@reps/shared/time';
import {
  AppText,
  BackControl,
  Button,
  Card,
  Checkbox,
  ChoiceGroup,
  HeroImage,
  Icon,
  IconButton,
  Screen,
  StatusBanner,
  type SubmitAttempt,
  TextButton,
  TextField,
  useSubmitErrors,
  useTheme,
} from '@reps/ui-native';
import { useNavigation, usePreventRemove } from 'expo-router';
import { Fragment, useEffect, useState } from 'react';
import { Alert, View } from 'react-native';
import { pendingKey } from '../../platform/journal.ts';
import { useJournalContext } from '../journal-context.ts';
import { DateField } from '../DateField.tsx';
import {
  FEATURE_F_005,
  FEATURE_F_008,
  FEATURE_F_015,
  FEATURE_F_038,
  FEATURE_F_099,
  FEATURE_F_102,
  FEATURE_F_103,
} from '../feature-constants.ts';
import { tFoodMarks } from '@reps/i18n/food-marks';
import { CatalogSearch } from './CatalogSearch.tsx';
import { MyFoodsTab } from './MyFoodsTab.tsx';
import { RecentEntries } from './RecentEntries.tsx';
import { EntryDetailsFields } from './EntryDetailsFields.tsx';
import { PickedFood } from './PickedFood.tsx';
import { emptyLabel, energyDraftOf, problemMessages } from './entry-form.ts';
import { useEntrySource } from './use-entry-source.ts';
import { foodRoutes } from '../routes.ts';
import {
  AMOUNT_UNIT_KEY,
  BASIS_KEY,
  dateOr,
  energyText,
  MEASURE_KEY,
  NUTRIENT_LABEL,
  PREP_KEY,
  shortDate,
  UNIT_KEY,
  UNITS,
  BASES,
} from './shared.ts';
import { useSave } from './use-save.ts';
import { ConflictPanel } from '../ConflictPanel.tsx';
import { RetryBlock } from '../RetryBlock.tsx';
import { LoadingLine } from '../ui.tsx';
import { ProductFacts } from './ProductFacts.tsx';
import { ScanFallbackSheet } from './ScanFallbackSheet.tsx';

/** What a refused draft says, in form order: the banner's key, every message and the field that takes focus. */
function refusal(problems: Partial<Record<FoodField, MessageKey>>) {
  const field = FIELD_ORDER.find((name) => problems[name]);
  const ordered = FIELD_ORDER.flatMap((name) => problems[name] ?? []);
  const keys = ordered.length > 0 ? ordered : Object.values(problems);
  const first: MessageKey = keys[0] ?? 'error.generic';
  return { first, field, messages: keys.length > 0 ? keys.map((key) => t(key)) : [t(first)] };
}

/** The saved entry a form starts from: edited, copied or replaced. */
export type EntrySource = { kind: 'edit' | 'copy' | 'replace'; id: Uuid };

const PREPS: ReadonlyArray<PreparationState> = ['not_stated', 'as_sold', 'prepared'];
const MEASURES: ReadonlyArray<PortionMeasure> = ['g', 'mL', 'serving'];
/** The fields in the order the form shows them: the first invalid one takes focus. */
const FIELD_ORDER: ReadonlyArray<FoodField> = [
  'labelEnergyValue',
  'energyUnit',
  'basis',
  'preparationState',
  'portionQuantity',
  ...NUTRIENT_KEYS,
  'wholePortionConfirmed',
];

export function FoodEntryScreen({
  mode,
  date,
  source,
  mealSlotId = null,
  product: given,
  scanned = false,
  manual = false,
}: {
  /** Opens on the Manual tab: the person asked to write the label. */
  manual?: boolean;
  /** A catalog product a new label entry starts from (Task 251): checked and saved by the person. */
  product?: CatalogProduct;
  /** The product came from a barcode scan, so the person may reject it (F-015). */
  scanned?: boolean;
  /** The meal a new entry was started from (F-038). */
  mealSlotId?: Uuid | null;
  mode: 'label' | 'energy';
  date: CivilDate | null;
  source?: EntrySource | undefined;
}) {
  const { accountId, online, today, zone } = useJournalContext();
  const theme = useTheme();
  const journalDate = date ?? today;
  const navigation = useNavigation();
  const [openedAt] = useState(() => Date.now());
  // The catalog product the form is filled from: given by the search screen, or picked in the search tab (Task 263).
  const [product, setProduct] = useState(given);
  const [chosenTab, setTab] = useState<'search' | 'recent' | 'favorite' | 'own' | 'manual'>(
    manual ? 'manual' : 'recent',
  );
  const [rejecting, setRejecting] = useState(false);
  const [label, setLabel] = useState<LabelEntryDraft>(() =>
    product ? catalogDraft(product, journalDate, zone) : emptyLabel(journalDate, zone),
  );
  const [energy, setEnergy] = useState<EnergyOnlyDraft>({
    route: 'energy_only',
    foodName: '',
    labelEnergyValue: '',
    energyUnit: null,
    wholePortionConfirmed: false,
    journalDate,
    entryZone: zone,
  });
  const [mealLabel, setMealLabel] = useState<string | null>(null);
  const [details, setDetails] = useState<EntryDetailsDraft>({
    mealSlotId: FEATURE_F_038 ? mealSlotId : null,
    time: '',
  });
  const [timeError, setTimeError] = useState<string>();
  const [copiedFromDate, setCopiedFromDate] = useState<CivilDate | null>(null);
  const [sourceDeleted, setSourceDeleted] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [blocked, setBlocked] = useState<MessageKey | null>(null);
  // A confirmed exit: the guard comes off in this render, then the effect below navigates.
  const [leave, setLeave] = useState<(() => void) | null>(null);
  const [attempt, setAttempt] = useState<SubmitAttempt | null>(null);
  const fieldRef = useSubmitErrors(attempt);
  const cycle = useSave<FoodEntry>((saved) => {
    setDirty(false);
    setLeave(() => () => foodRoutes.day(saved.journalDate));
  });
  const sourceId = source?.id ?? null;
  const sourceKind = source?.kind ?? null;

  // An energy-only entry being edited opens the energy form (F-033).
  const [loaded, setLoaded, retrySource] = useEntrySource(sourceId, accountId, (entry) => {
    if (sourceKind !== 'copy') setDetails({ mealSlotId: entry.mealSlotId ?? null, time: entryTime(entry) });
    if (sourceKind === 'edit') {
      if (entry.route === 'energy_only') setEnergy(energyDraftOf(entry));
      else setLabel(draftFromEntry(entry));
    } else if (sourceKind === 'copy') {
      const copy = prefillCopy(entry, journalDate);
      // BR-014 exception: a deleted source keeps the copied values and clears the link.
      const deleted = entry.deletedAt !== null;
      setSourceDeleted(deleted);
      setCopiedFromDate(copy.copiedFromDate);
      setLabel({ ...copy.draft, entryZone: zone, copiedFrom: deleted ? null : copy.draft.copiedFrom });
    } else if (sourceKind === 'replace' && date === null) {
      setLabel((d) => ({ ...d, journalDate: entry.journalDate }));
    }
  });

  // Android back and the iOS swipe ask the same question as the Back button (usePreventRemove).
  const guarded = leave === null && (dirty || cycle.state.kind === 'unconfirmed');
  // `proceed` is where the person was going: the blocked action, or back for the Back button.
  const askToLeave = (proceed: () => void = foodRoutes.back) => {
    if (cycle.state.kind === 'unconfirmed') {
      const day = dateOr((mode === 'label' ? label : energy).journalDate, today);
      return Alert.alert(t('food.form.leaveUnconfirmed'), undefined, [
        { text: t('food.form.stay'), style: 'cancel' },
        { text: t('food.form.checkDay'), onPress: () => setLeave(() => () => foodRoutes.day(day)) },
      ]);
    }
    Alert.alert(t('food.form.discard.title'), undefined, [
      { text: t('food.form.keepEditing'), style: 'cancel' },
      { text: t('food.form.discard'), style: 'destructive', onPress: () => setLeave(() => proceed) },
    ]);
  };
  usePreventRemove(guarded, ({ data }) => askToLeave(() => navigation.dispatch(data.action)));
  // Declared after the guard, so the guard is already off when this navigates.
  useEffect(() => leave?.(), [leave]);

  if (accountId === null) return null;
  const energyEdit = loaded.kind === 'ready' && sourceKind === 'edit' && loaded.entry.route === 'energy_only';
  const isLabel = mode === 'label' && !energyEdit;
  const draft = isLabel ? label : energy;
  const problems = problemMessages(draft);
  const refused = refusal(problems);
  // Without its source a form would save a new entry instead of the edit, copy or replacement.
  const locked = cycle.locked || (loaded.kind !== 'none' && loaded.kind !== 'ready');
  const update = (next: Partial<LabelEntryDraft> & Partial<EnergyOnlyDraft>) => {
    setBlocked(null);
    setDirty(true);
    if (isLabel) setLabel((d) => ({ ...d, ...next }) as LabelEntryDraft);
    else setEnergy((d) => ({ ...d, ...next }) as EnergyOnlyDraft);
  };
  const shown = (field: FoodField): string | undefined => {
    const key = problems[field];
    return key && showAll ? t(key) : undefined;
  };
  const errorProp = (field: FoodField): { errorText: string } | Record<string, never> => {
    const text = shown(field);
    return text ? { errorText: text } : {};
  };

  // The scanned product is the wrong one: the values it filled and the person left alone go; what the person typed, the
  // portion, the date, the meal and the time stay.
  const dropProduct = () => {
    const filled = product ? catalogDraft(product, journalDate, zone) : null;
    setRejecting(false);
    setProduct(undefined);
    setLabel((d) => {
      const empty = emptyLabel(journalDate, zone);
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
    setShowAll(false);
    setBlocked(null);
  };

  const portion = computePortionEnergy({
    labelEnergyValue: readDecimal(label.labelEnergyValue),
    basis: label.basis,
    portionQuantity: readDecimal(label.portionQuantity),
  });
  const measure = label.portionMeasure ?? (label.basis ? BASIS_MEASURE[label.basis] : null);
  const measureOk =
    label.basis === null || label.portionMeasure === null || label.portionMeasure === BASIS_MEASURE[label.basis];
  const preview =
    isLabel &&
    portion.ok &&
    label.energyUnit !== null &&
    measureOk &&
    !problems.portionQuantity &&
    !problems.preparationState
      ? energyText(portion.value, label.energyUnit)
      : null;

  const onSave = () => {
    if (!online) {
      setAttempt({ messages: [t('error.offlineWrite')] });
      return setBlocked('error.offlineWrite');
    }
    const entry = loaded.kind === 'ready' ? loaded.entry : null;
    const editing = sourceKind === 'edit' && entry !== null;
    const checked = validateFoodEntryInput(draft, editing ? {} : { elapsedMs: Math.max(0, Date.now() - openedAt) });
    if (!checked.ok) {
      setShowAll(true);
      setAttempt({ messages: refused.messages, field: refused.field });
      return setBlocked(refused.first);
    }
    const extra = entryDetails(details, {
      journalDate: checked.value.journalDate,
      zone: checked.value.entryZone,
      saved: sourceKind === 'copy' ? null : entry,
    });
    if (!extra.ok) {
      setAttempt({ messages: [tSlot('food.entry.time.skipped')] });
      return setTimeError(tSlot('food.entry.time.skipped'));
    }
    const input = { ...checked.value, ...extra.value };
    const opts = (operationId: OperationId) => ({ operationId, accountId });
    if (editing) {
      // After a conflict the person chose to reapply: the new base is the current revision (BR-020).
      const revise = { entryId: entry.id, baseRevision: cycle.conflict?.revision ?? entry.revision, input };
      cycle.save(
        (id) => foodData.reviseFoodEntry(revise, opts(id)),
        pendingKey(accountId, 'food_revise_entry', entry.id),
        revise,
      );
    } else if (sourceKind === 'replace' && entry !== null && input.route !== 'energy_only') {
      const replace = { entryId: entry.id, baseRevision: cycle.conflict?.revision ?? entry.revision, input };
      cycle.save(
        async (id) => {
          const done = await foodData.replaceEnergyOnlyEntry(replace, opts(id));
          return done.ok ? { ok: true as const, value: done.value.replacement } : done;
        },
        pendingKey(accountId, 'food_replace_energy_only', entry.id),
        replace,
      );
    } else {
      cycle.save(
        (id) => foodData.saveFoodEntry(input, opts(id)),
        pendingKey(accountId, 'food_save_entry', 'new'),
        input,
      );
    }
  };

  const title: MessageKey =
    sourceKind === 'edit'
      ? 'food.form.title.edit'
      : sourceKind === 'copy'
        ? 'food.form.title.copy'
        : isLabel
          ? 'food.form.title.new'
          : 'food.energy.title';
  const dateProblem = parseCivilDate(draft.journalDate).ok ? undefined : t('error.generic');
  const conflict = cycle.conflict;
  // The three ways to add a new label entry (Task 263, F-102).
  const tabs =
    FEATURE_F_102 && mode === 'label' && !source && !given
      ? [
          ...(FEATURE_F_005 ? (['search'] as const) : []),
          'recent' as const,
          ...(FEATURE_F_008 ? (['favorite'] as const) : []),
          ...(FEATURE_F_099 ? (['own'] as const) : []),
          'manual' as const,
        ]
      : [];
  // "Recente" is the drawn first tab; a form with no tabs (edit, copy, a given product) is the manual one.
  const tab = tabs.find((value) => value === chosenTab) ?? 'manual';
  const pickProduct = (picked: CatalogProduct) => {
    setProduct(picked);
    setLabel((d) => ({ ...catalogDraft(picked, journalDate, zone), journalDate: d.journalDate }));
    setShowAll(false);
    setBlocked(null);
    setDirty(true);
    setTab('manual');
  };
  const detailsFields = FEATURE_F_103 ? (
    <EntryDetailsFields
      accountId={accountId}
      online={online}
      value={details}
      onChange={(next) => {
        setDirty(true);
        setTimeError(undefined);
        setDetails(next);
      }}
      disabled={locked}
      timeError={timeError}
      onMealLabel={setMealLabel}
    />
  ) : null;
  // The energy-only form is one card (drawing doar-energie); the label form draws its groups in cards (drawing
  // editeaza-intrarea, and the web's form card when adding).
  const FormFrame = isLabel ? Fragment : Card;
  const editMode = sourceKind === 'edit' && isLabel;
  const Group = isLabel ? Card : Fragment;
  const step = (direction: 1 | -1) => () =>
    update({ portionQuantity: stepPortion(label.portionQuantity, label.basis, direction) });
  const nutrientFields = (
    <>
      <AppText accessibilityRole="header">{t('food.nutrient.section')}</AppText>
      {NUTRIENT_KEYS.map((key) => (
        <TextField
          key={key}
          ref={fieldRef(key)}
          label={[t(NUTRIENT_LABEL[key]), t(AMOUNT_UNIT_KEY[NUTRIENT_UNIT[key]])].join(', ')}
          value={label.nutrients?.[key] ?? ''}
          keyboardType="decimal-pad"
          editable={!locked}
          onChangeText={(raw) => update({ nutrients: { ...label.nutrients, [key]: raw } })}
          {...errorProp(key as NutrientKey)}
        />
      ))}
    </>
  );
  return (
    <Screen scroll>
      <BackControl label={t('action.back')} onPress={guarded ? () => askToLeave() : foodRoutes.back} />
      <View
        style={
          isLabel
            ? { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.space4 }
            : { flexDirection: 'column-reverse', alignItems: 'center', gap: theme.spacing.space4 }
        }
      >
        <View style={{ flexShrink: 1, gap: theme.spacing.space1 }}>
          <AppText variant="title">{t(title)}</AppText>
          {editMode ? (
            <View style={{ flexDirection: 'row', gap: theme.spacing.space1 }}>
              <Icon name="info" color={theme.colors.focus} />
              <AppText color="muted" shrink>
                {tFoodMarks('food.form.verify')}
              </AppText>
            </View>
          ) : null}
        </View>
        <View style={isLabel ? { marginLeft: 'auto' } : null}>
          {isLabel ? (
            mealLabel && !editMode ? (
              <View
                style={{
                  backgroundColor: `${theme.colors.brand}24`,
                  borderRadius: theme.radius.pill,
                  paddingHorizontal: theme.spacing.space4,
                  paddingVertical: theme.spacing.space2,
                }}
              >
                <AppText color="focus" weight="700">
                  {mealLabel}
                </AppText>
              </View>
            ) : null
          ) : (
            <HeroImage art="doar-energie" variant="thumb" />
          )}
        </View>
      </View>
      {sourceKind === 'replace' && loaded.kind === 'ready' ? (
        <AppText color="muted">{t('food.form.replaces', { date: shortDate(loaded.entry.journalDate, today) })}</AppText>
      ) : null}
      {isLabel && tab === 'manual' && !editMode ? detailsFields : null}
      {tabs.length > 0 && FEATURE_F_005 && tab !== 'search' ? (
        <Button
          variant="secondary"
          icon="search"
          label={tFoodMarks('food.add.searchBar')}
          disabled={locked}
          onPress={() => setTab('search')}
        />
      ) : null}
      {tab === 'search' ? (
        <CatalogSearch onPick={pickProduct} marks={FEATURE_F_008 ? { accountId, online } : undefined} />
      ) : null}
      {tabs.length > 0 ? (
        <ChoiceGroup
          legend={tFoodMarks('food.add.legend')}
          layout="segmented"
          value={tab === 'search' ? null : tab}
          // The search is the bar above, not one of the tabs.
          options={tabs
            .filter((value) => value !== 'search')
            .map((value) => ({ value, label: tFoodMarks(`food.add.${value}`) }))}
          disabled={locked}
          onChange={setTab}
        />
      ) : null}
      {tab === 'favorite' || tab === 'own' ? (
        <MyFoodsTab
          key={tab}
          kind={tab}
          accountId={accountId}
          online={online}
          today={dateOr(label.journalDate, today)}
          zone={zone}
          meal={details.mealSlotId}
          onPick={pickProduct}
        />
      ) : null}
      {tab === 'recent' ? (
        <>
          <AppText accessibilityRole="header" weight="700">
            {tFoodMarks('food.add.quick')}
          </AppText>
          <RecentEntries date={dateOr(label.journalDate, today)} meal={details.mealSlotId} />
        </>
      ) : null}
      {/* The other tabs use the chosen meal too: it sits under their content. */}
      {isLabel && tab !== 'manual' ? detailsFields : null}
      {product && tab === 'manual' ? (
        <AppText color="muted">{[t('food.catalog.check'), t('food.catalog.attribution')].join(' ')}</AppText>
      ) : null}
      {FEATURE_F_015 && scanned && product && tab === 'manual' ? (
        <>
          <Button
            variant="secondary"
            label={t('food.scan.fallback.reject')}
            disabled={locked}
            onPress={() => setRejecting(true)}
          />
          <ScanFallbackSheet
            open={rejecting}
            reason="wrong_choice"
            onEnterLabel={dropProduct}
            onSearchName={() => {
              // The form stays underneath with what was typed, without the rejected product.
              dropProduct();
              foodRoutes.search(dateOr(label.journalDate, today), details.mealSlotId ?? undefined);
            }}
            onCancel={() => setRejecting(false)}
            accountId={accountId}
          />
        </>
      ) : null}
      {product && tab === 'manual' ? (
        <ProductFacts
          key={product.id}
          productId={product.id}
          name={product.name}
          facts={product.facts}
          onPortion={(portionQuantity) => !locked && update({ portionQuantity, portionMeasure: 'g' })}
        />
      ) : null}
      {sourceDeleted ? <AppText color="muted">{t('food.form.sourceDeleted')}</AppText> : null}
      {loaded.kind === 'loading' ? <LoadingLine /> : null}
      {loaded.kind === 'missing' ? (
        <StatusBanner tone="error" message={t(loaded.offline ? 'food.day.offlineNotLoaded' : 'food.detail.missing')} />
      ) : null}
      {loaded.kind === 'error' ? <RetryBlock error={loaded.error} onRetry={retrySource} /> : null}
      {conflict ? (
        <ConflictPanel
          onReapply={onSave}
          onDrop={() => {
            if (conflict.route === 'energy_only') setEnergy(energyDraftOf(conflict));
            else setLabel(draftFromEntry(conflict));
            setLoaded({ kind: 'ready', entry: conflict });
            setDetails({ mealSlotId: conflict.mealSlotId ?? null, time: entryTime(conflict) });
            cycle.clearConflict();
          }}
        >
          <AppText>{[t('conflict.current'), energyText(conflict.energyValue, conflict.energyUnit)].join(': ')}</AppText>
          <AppText>
            {[
              t('conflict.mine'),
              // An energy-only entry has no portion preview: the typed value is "mine".
              isLabel
                ? (preview ?? '')
                : [energy.labelEnergyValue, energy.energyUnit ? t(UNIT_KEY[energy.energyUnit]) : ''].join(' '),
            ].join(': ')}
          </AppText>
        </ConflictPanel>
      ) : null}
      {!editMode && tab === 'manual' && isLabel && (product || portionMacros(label).length > 0) ? (
        <PickedFood
          draft={label}
          measure={measure}
          energy={preview}
          locked={locked}
          meal={source ? null : mealLabel}
          onPortion={(portionQuantity) => update({ portionQuantity })}
        />
      ) : null}
      {tab === 'manual' ? (
        <FormFrame>
          <Group>
            {isLabel ? (
              <TextField
                label={t('food.form.name')}
                value={draft.foodName}
                editable={!locked}
                onChangeText={(foodName) => update({ foodName })}
              />
            ) : null}
            <TextField
              label={t(isLabel ? 'food.form.value' : 'food.energy.value')}
              value={draft.labelEnergyValue}
              keyboardType="decimal-pad"
              editable={!locked}
              onChangeText={(labelEnergyValue) => update({ labelEnergyValue })}
              {...(!isLabel && draft.energyUnit ? { suffix: t(UNIT_KEY[draft.energyUnit]) } : {})}
              ref={fieldRef('labelEnergyValue')}
              {...errorProp('labelEnergyValue')}
            />
            <ChoiceGroup
              ref={fieldRef('energyUnit')}
              legend={t('food.form.unit')}
              layout={isLabel ? 'pills' : 'segmented'}
              value={draft.energyUnit}
              options={UNITS.map((u) => ({ value: u, label: t(UNIT_KEY[u]) }))}
              disabled={locked}
              onChange={(energyUnit) => update({ energyUnit })}
              {...errorProp('energyUnit')}
            />
            {isLabel ? null : (
              <TextField
                label={t('food.energy.description')}
                placeholder={t('food.energy.description.placeholder')}
                value={draft.foodName}
                editable={!locked}
                onChangeText={(foodName) => update({ foodName })}
              />
            )}
            {isLabel ? (
              <>
                <ChoiceGroup
                  ref={fieldRef('basis')}
                  legend={t('food.form.basis')}
                  value={label.basis}
                  options={BASES.map((b) => ({ value: b, label: t(BASIS_KEY[b]) }))}
                  disabled={locked}
                  onChange={(basis) => {
                    // The hidden macros belong to the basis of the product or of the entry the form started from.
                    const origin = product
                      ? catalogDraft(product, journalDate, zone)
                      : loaded.kind === 'ready'
                        ? draftFromEntry(loaded.entry)
                        : null;
                    update({
                      basis,
                      ...(origin ? { macros: macrosOnBasis(origin, basis) } : {}),
                      ...(origin && product ? { nutrients: nutrientsOnBasis(origin, basis, label.nutrients) } : {}),
                    });
                  }}
                  {...errorProp('basis')}
                />
                <ChoiceGroup
                  ref={fieldRef('preparationState')}
                  legend={t('food.form.prep')}
                  value={label.preparationState}
                  options={PREPS.map((p) => ({ value: p, label: t(PREP_KEY[p]) }))}
                  disabled={locked}
                  onChange={(preparationState) =>
                    update({
                      preparationState,
                      weighedPrepared: preparationState === 'as_sold' && label.weighedPrepared,
                    })
                  }
                  {...errorProp('preparationState')}
                />
              </>
            ) : null}
          </Group>
          {isLabel ? (
            <>
              <Group>
                <TextField
                  ref={fieldRef('portionQuantity')}
                  label={t('food.form.portion')}
                  hint={t('food.form.sameState')}
                  value={label.portionQuantity}
                  keyboardType="decimal-pad"
                  editable={!locked}
                  onChangeText={(portionQuantity) => update({ portionQuantity })}
                  {...errorProp('portionQuantity')}
                />
                {sourceKind === 'copy' && copiedFromDate ? (
                  <AppText variant="caption" color="muted">
                    {t('food.form.copiedFrom', { date: shortDate(copiedFromDate, today) })}
                  </AppText>
                ) : null}
                <ChoiceGroup
                  legend={t('food.form.measure')}
                  value={measure}
                  options={MEASURES.map((m) => ({ value: m, label: t(MEASURE_KEY[m]) }))}
                  disabled={locked}
                  onChange={(portionMeasure) => update({ portionMeasure })}
                />
                {label.preparationState === 'as_sold' ? (
                  <Checkbox
                    label={t('food.form.weighedPrepared')}
                    checked={label.weighedPrepared}
                    disabled={locked}
                    onChange={(weighedPrepared) => update({ weighedPrepared })}
                  />
                ) : null}
                {editMode ? (
                  <>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                      <IconButton icon="minus" label={t('food.portion.less')} disabled={locked} onPress={step(-1)} />
                      <IconButton icon="plus" label={t('food.portion.more')} disabled={locked} onPress={step(1)} />
                    </View>
                    {portionMacros(label).map((line) => (
                      <AppText key={line} variant="caption">
                        {line}
                      </AppText>
                    ))}
                    {nutrientFields}
                  </>
                ) : null}
              </Group>
              <Group>
                {editMode ? <Icon name="flame" color={theme.colors.focus} size={24} /> : null}
                <AppText variant="caption" color="muted">
                  {t('food.form.preview')}
                </AppText>
                {editMode ? (
                  <AppText variant="caption" color="muted">
                    {tFoodMarks('food.form.auto')}
                  </AppText>
                ) : null}
                <AppText {...(editMode ? { variant: 'title' as const, color: 'focus' as const } : {})}>
                  {preview ?? t('food.form.previewEmpty')}
                </AppText>
              </Group>
              {editMode ? null : <Group>{nutrientFields}</Group>}
            </>
          ) : (
            <Checkbox
              ref={fieldRef('wholePortionConfirmed')}
              label={t('food.energy.confirm')}
              checked={energy.wholePortionConfirmed}
              disabled={locked}
              onChange={(wholePortionConfirmed) => update({ wholePortionConfirmed })}
              {...errorProp('wholePortionConfirmed')}
            />
          )}
          <Group>
            {isLabel && !editMode ? null : detailsFields}
            <DateField
              label={t('food.form.date')}
              initial={today}
              value={draft.journalDate}
              disabled={locked}
              onChange={(next) => update({ journalDate: next })}
              {...(dateProblem && showAll ? { errorText: dateProblem } : {})}
            />
          </Group>
          {blocked ? <StatusBanner tone="error" message={t(blocked)} /> : null}
          {cycle.state.kind === 'error' ? <StatusBanner tone="error" message={t(cycle.state.messageKey)} /> : null}
          {cycle.state.kind === 'saving' ? <StatusBanner message={t('state.saving')} /> : null}
          {cycle.state.kind === 'unconfirmed' ? (
            <>
              <StatusBanner message={t('food.form.unconfirmed')} />
              <Button label={t('action.retry')} onPress={cycle.retry} />
            </>
          ) : (
            <Button
              label={
                sourceKind === 'edit'
                  ? t('action.saveChanges')
                  : mealLabel
                    ? t('food.form.saveTo', { meal: mealLabel })
                    : t('food.form.save')
              }
              disabled={cycle.state.kind === 'saving' || locked}
              onPress={onSave}
            />
          )}
          {isLabel || source ? null : (
            <View style={{ alignSelf: 'center' }}>
              <TextButton
                label={t('food.add.label')}
                onPress={() => foodRoutes.enterLabel(dateOr(draft.journalDate, today))}
              />
            </View>
          )}
        </FormFrame>
      ) : null}
    </Screen>
  );
}
