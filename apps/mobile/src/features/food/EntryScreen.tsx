// The native entry forms of the food domain (F-014 Label entry and energy computation; F-006 energy-only entry; web: SCR-012
// and SCR-014): the label's values and the eaten portion, with the portion's energy previewed from the same
// `computePortionEnergy` as the web (E = V × P × f, unrounded, BR-001, rounded once for display, BR-006). Save is
// enabled only on a valid draft (the same `validateFoodEntryInput`; the server repeats the checks, ADR-012). One
// operation id per intended save: an unconfirmed save locks the form and Retry resends the same id (BR-019); offline
// sends nothing and keeps the values (D-345, ADR-010).
// Task 745 adds the other modes of the same form, as the web's SCR-012 has them: edit (C-FO-02, an energy-only entry is
// edited in the energy form), copy (C-FO-12, D-340: today's date, the source's inputs, `copiedFrom`), replace an
// energy-only entry (C-FO-05, BR-013) and the optional nutrient fields (F-094). A stale revision shows the conflict choice.
import { t, type MessageKey } from '@reps/i18n';
import { tSlot } from '@reps/i18n/w4food';
import {
  BASIS_MEASURE,
  computePortionEnergy,
  draftFromEntry,
  entryDetails,
  entryTime,
  foodData,
  NUTRIENT_KEYS,
  NUTRIENT_UNIT,
  prefillCopy,
  readDecimal,
  validateFoodEntryInput,
  type Basis,
  type EnergyOnlyDraft,
  type EnergyUnit,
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
import { AppText, Button, Checkbox, ChoiceGroup, Screen, StatusBanner, TextField } from '@reps/ui-native';
import { useEffect, useState } from 'react';
import { Alert } from 'react-native';
import { pendingKey } from '../../platform/journal.ts';
import { useJournalContext } from '../journal-context.ts';
import { DateField } from '../DateField.tsx';
import { FEATURE_F_038, FEATURE_F_103 } from '../feature-constants.ts';
import { EntryDetailsFields } from './EntryDetailsFields.tsx';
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
} from './shared.ts';
import { useSave } from './use-save.ts';

/** The saved entry a form starts from: edited, copied or replaced. */
export type EntrySource = { kind: 'edit' | 'copy' | 'replace'; id: Uuid };
type SourceLoad =
  { kind: 'none' } | { kind: 'loading' } | { kind: 'missing'; offline: boolean } | { kind: 'ready'; entry: FoodEntry };

const UNITS: ReadonlyArray<EnergyUnit> = ['kcal', 'kJ'];
const BASES: ReadonlyArray<Basis> = ['per_100_g', 'per_100_ml', 'per_serving'];
const PREPS: ReadonlyArray<PreparationState> = ['not_stated', 'as_sold', 'prepared'];
const MEASURES: ReadonlyArray<PortionMeasure> = ['g', 'mL', 'serving'];

const decimalOf = readDecimal;

/** The message of the first failing rule of a field (screens.md SCR-012 Validation). */
function problemMessages(draft: LabelEntryDraft | EnergyOnlyDraft): Partial<Record<FoodField, MessageKey>> {
  const checked = validateFoodEntryInput(draft);
  if (checked.ok) return {};
  const out: Partial<Record<FoodField, MessageKey>> = {};
  for (const problem of checked.error) {
    if (out[problem.field]) continue;
    out[problem.field] =
      problem.field === 'labelEnergyValue'
        ? decimalOf(draft.labelEnergyValue) === null
          ? 'form.number'
          : 'form.notNegative'
        : problem.field === 'energyUnit'
          ? 'food.form.unitRequired'
          : problem.field === 'basis'
            ? 'food.form.basisRequired'
            : problem.field === 'preparationState'
              ? 'food.form.needPrepared'
              : problem.field === 'wholePortionConfirmed'
                ? 'food.energy.confirmHint'
                : problem.field === 'portionQuantity'
                  ? problem.code === 'measure_mismatch'
                    ? 'basis' in draft && draft.basis === 'per_100_ml'
                      ? 'food.form.needMl'
                      : 'basis' in draft && draft.basis === 'per_serving'
                        ? 'food.form.needServings'
                        : 'food.form.needGrams'
                    : decimalOf('portionQuantity' in draft ? draft.portionQuantity : '') === null
                      ? 'form.number'
                      : 'food.form.portionPositive'
                  : (NUTRIENT_KEYS as ReadonlyArray<string>).includes(problem.field)
                    ? 'food.nutrient.invalid'
                    : 'error.generic';
  }
  return out;
}

const emptyLabel = (journalDate: string, entryZone: string): LabelEntryDraft => ({
  route: 'manual',
  foodName: '',
  labelEnergyValue: '',
  energyUnit: null,
  basis: null,
  preparationState: 'not_stated',
  weighedPrepared: false,
  portionQuantity: '',
  portionMeasure: null,
  journalDate,
  entryZone,
  copiedFrom: null,
});

export function FoodEntryScreen({
  mode,
  date,
  source,
  mealSlotId = null,
}: {
  /** The meal a new entry was started from (F-038). */
  mealSlotId?: Uuid | null;
  mode: 'label' | 'energy';
  date: CivilDate | null;
  source?: EntrySource | undefined;
}) {
  const { accountId, online, today, zone } = useJournalContext();
  const journalDate = date ?? today;
  const [openedAt] = useState(() => Date.now());
  const [label, setLabel] = useState<LabelEntryDraft>(() => emptyLabel(journalDate, zone));
  const [energy, setEnergy] = useState<EnergyOnlyDraft>({
    route: 'energy_only',
    foodName: '',
    labelEnergyValue: '',
    energyUnit: null,
    wholePortionConfirmed: false,
    journalDate,
    entryZone: zone,
  });
  const [details, setDetails] = useState<EntryDetailsDraft>({
    mealSlotId: FEATURE_F_038 ? mealSlotId : null,
    time: '',
  });
  const [timeError, setTimeError] = useState<string>();
  const [loaded, setLoaded] = useState<SourceLoad>(source ? { kind: 'loading' } : { kind: 'none' });
  const [copiedFromDate, setCopiedFromDate] = useState<CivilDate | null>(null);
  const [sourceDeleted, setSourceDeleted] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [blocked, setBlocked] = useState<MessageKey | null>(null);
  const cycle = useSave<FoodEntry>((saved) => {
    setDirty(false);
    foodRoutes.day(saved.journalDate);
  });
  const sourceId = source?.id ?? null;
  const sourceKind = source?.kind ?? null;

  // The saved entry is read once; an energy-only entry being edited opens the energy form (F-033).
  useEffect(() => {
    if (sourceId === null || accountId === null) return;
    let live = true;
    void foodData.getFoodEntry({ entryId: sourceId, accountId }).then((found) => {
      if (!live) return;
      if (!found.ok) return setLoaded({ kind: 'missing', offline: found.error.kind === 'offline' });
      const entry = found.value;
      setLoaded({ kind: 'ready', entry });
      if (sourceKind !== 'copy') setDetails({ mealSlotId: entry.mealSlotId ?? null, time: entryTime(entry) });
      if (sourceKind === 'edit') {
        if (entry.route === 'energy_only') setEnergy(energyDraftOf(entry));
        else setLabel(draftFromEntry(entry));
      } else if (sourceKind === 'copy') {
        const copy = prefillCopy(entry, today);
        // BR-014 exception: a deleted source keeps the copied values and clears the link.
        const deleted = entry.deletedAt !== null;
        setSourceDeleted(deleted);
        setCopiedFromDate(copy.copiedFromDate);
        setLabel({ ...copy.draft, entryZone: zone, copiedFrom: deleted ? null : copy.draft.copiedFrom });
      } else if (sourceKind === 'replace' && date === null) {
        setLabel((d) => ({ ...d, journalDate: entry.journalDate }));
      }
    });
    return () => {
      live = false;
    };
    // The source is read once per screen (the route does not change while mounted).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sourceId, sourceKind, accountId]);

  if (accountId === null) return null;
  const energyEdit = loaded.kind === 'ready' && sourceKind === 'edit' && loaded.entry.route === 'energy_only';
  const isLabel = mode === 'label' && !energyEdit;
  const draft = isLabel ? label : energy;
  const problems = problemMessages(draft);
  const locked = cycle.locked || loaded.kind === 'loading' || loaded.kind === 'missing';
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

  const portion = computePortionEnergy({
    labelEnergyValue: decimalOf(label.labelEnergyValue),
    basis: label.basis,
    portionQuantity: decimalOf(label.portionQuantity),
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
    if (!online) return setBlocked('error.offlineWrite');
    const entry = loaded.kind === 'ready' ? loaded.entry : null;
    const editing = sourceKind === 'edit' && entry !== null;
    const checked = validateFoodEntryInput(draft, editing ? {} : { elapsedMs: Math.max(0, Date.now() - openedAt) });
    if (!checked.ok) {
      setShowAll(true);
      const first = Object.values(problems)[0];
      return setBlocked(first ?? 'error.generic');
    }
    const extra = entryDetails(details, {
      journalDate: checked.value.journalDate,
      zone: checked.value.entryZone,
      saved: sourceKind === 'copy' ? null : entry,
    });
    if (!extra.ok) return setTimeError(tSlot('food.entry.time.skipped'));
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

  const back = () => {
    const day = dateOr(draft.journalDate, today);
    if (cycle.state.kind === 'unconfirmed') {
      return Alert.alert(t('food.form.leaveUnconfirmed'), undefined, [
        { text: t('food.form.stay'), style: 'cancel' },
        { text: t('food.form.checkDay'), onPress: () => foodRoutes.day(day) },
      ]);
    }
    if (dirty) {
      return Alert.alert(t('food.form.discard.title'), undefined, [
        { text: t('food.form.keepEditing'), style: 'cancel' },
        { text: t('food.form.discard'), style: 'destructive', onPress: foodRoutes.back },
      ]);
    }
    foodRoutes.back();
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
  return (
    <Screen scroll>
      <Button variant="secondary" label={t('action.back')} onPress={back} />
      <AppText variant="title">{t(title)}</AppText>
      {sourceKind === 'replace' && loaded.kind === 'ready' ? (
        <AppText color="muted">{t('food.form.replaces', { date: shortDate(loaded.entry.journalDate, today) })}</AppText>
      ) : null}
      {sourceDeleted ? <AppText color="muted">{t('food.form.sourceDeleted')}</AppText> : null}
      {loaded.kind === 'loading' ? <AppText color="muted">{t('state.loading')}</AppText> : null}
      {loaded.kind === 'missing' ? (
        <StatusBanner tone="error" message={t(loaded.offline ? 'food.day.offlineNotLoaded' : 'food.detail.missing')} />
      ) : null}
      {conflict ? (
        <>
          <StatusBanner tone="error" message={t('conflict.title')} />
          <AppText>{[t('conflict.current'), energyText(conflict.energyValue, conflict.energyUnit)].join(': ')}</AppText>
          <AppText>{[t('conflict.mine'), preview ?? ''].join(': ')}</AppText>
          <Button label={t('conflict.reapply')} onPress={onSave} />
          <Button
            variant="secondary"
            label={t('conflict.drop')}
            onPress={() => {
              if (conflict.route === 'energy_only') setEnergy(energyDraftOf(conflict));
              else setLabel(draftFromEntry(conflict));
              setLoaded({ kind: 'ready', entry: conflict });
              setDetails({ mealSlotId: conflict.mealSlotId ?? null, time: entryTime(conflict) });
              cycle.clearConflict();
            }}
          />
        </>
      ) : null}
      <TextField
        label={t(isLabel ? 'food.form.name' : 'food.energy.description')}
        value={draft.foodName}
        editable={!locked}
        onChangeText={(foodName) => update({ foodName })}
      />
      <TextField
        label={t(isLabel ? 'food.form.value' : 'food.energy.value')}
        value={draft.labelEnergyValue}
        keyboardType="decimal-pad"
        editable={!locked}
        onChangeText={(labelEnergyValue) => update({ labelEnergyValue })}
        {...errorProp('labelEnergyValue')}
      />
      <ChoiceGroup
        legend={t('food.form.unit')}
        value={draft.energyUnit}
        options={UNITS.map((u) => ({ value: u, label: t(UNIT_KEY[u]) }))}
        disabled={locked}
        onChange={(energyUnit) => update({ energyUnit })}
        {...errorProp('energyUnit')}
      />
      {isLabel ? (
        <>
          <ChoiceGroup
            legend={t('food.form.basis')}
            value={label.basis}
            options={BASES.map((b) => ({ value: b, label: t(BASIS_KEY[b]) }))}
            disabled={locked}
            onChange={(basis) => update({ basis })}
            {...errorProp('basis')}
          />
          <ChoiceGroup
            legend={t('food.form.prep')}
            value={label.preparationState}
            options={PREPS.map((p) => ({ value: p, label: t(PREP_KEY[p]) }))}
            disabled={locked}
            onChange={(preparationState) =>
              update({ preparationState, weighedPrepared: preparationState === 'as_sold' && label.weighedPrepared })
            }
            {...errorProp('preparationState')}
          />
          <TextField
            label={t('food.form.portion')}
            placeholder={t('food.form.sameState')}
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
          <AppText variant="caption" color="muted">
            {t('food.form.preview')}
          </AppText>
          <AppText accessibilityLiveRegion="polite">{preview ?? t('food.form.previewEmpty')}</AppText>
          <AppText accessibilityRole="header" color="muted">
            {t('food.nutrient.section')}
          </AppText>
          {NUTRIENT_KEYS.map((key) => (
            <TextField
              key={key}
              label={[t(NUTRIENT_LABEL[key]), t(AMOUNT_UNIT_KEY[NUTRIENT_UNIT[key]])].join(', ')}
              value={label.nutrients?.[key] ?? ''}
              keyboardType="decimal-pad"
              editable={!locked}
              onChangeText={(raw) => update({ nutrients: { ...label.nutrients, [key]: raw } })}
              {...errorProp(key as NutrientKey)}
            />
          ))}
        </>
      ) : (
        <Checkbox
          label={t('food.energy.confirm')}
          checked={energy.wholePortionConfirmed}
          disabled={locked}
          onChange={(wholePortionConfirmed) => update({ wholePortionConfirmed })}
          {...errorProp('wholePortionConfirmed')}
        />
      )}
      <DateField
        label={t('food.form.date')}
        initial={today}
        value={draft.journalDate}
        disabled={locked}
        onChange={(next) => update({ journalDate: next })}
        {...(dateProblem && showAll ? { errorText: dateProblem } : {})}
      />
      {FEATURE_F_103 ? (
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
        />
      ) : null}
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
          label={t(sourceKind === 'edit' ? 'action.saveChanges' : 'food.form.save')}
          disabled={cycle.state.kind === 'saving' || locked}
          onPress={onSave}
        />
      )}
    </Screen>
  );
}

/** The energy form's draft of a saved energy-only entry (its stored value, confirmed as the whole portion). */
function energyDraftOf(entry: FoodEntry): EnergyOnlyDraft {
  return {
    route: 'energy_only',
    foodName: entry.foodName ?? '',
    labelEnergyValue: entry.labelEnergyValue.replace('.', ','),
    energyUnit: entry.energyUnit,
    wholePortionConfirmed: true,
    journalDate: entry.journalDate,
    entryZone: entry.entryZone,
  };
}
