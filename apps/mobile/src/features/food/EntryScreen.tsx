// The native entry forms of the food domain (F-014 Label entry and energy computation; F-006 energy-only entry; web: SCR-012
// and SCR-014): the label's values and the eaten portion, with the portion's energy previewed from the same
// `computePortionEnergy` as the web (E = V × P × f, unrounded, BR-001, rounded once for display, BR-006). Save is
// enabled only on a valid draft (the same `validateFoodEntryInput`; the server repeats the checks, ADR-012). One
// operation id per intended save: an unconfirmed save locks the form and Retry resends the same id (BR-019); offline
// sends nothing and keeps the values (D-345, ADR-010).
import { t, type MessageKey } from '@ritm/i18n';
import {
  computePortionEnergy,
  foodData,
  validateFoodEntryInput,
  type Basis,
  type EnergyOnlyDraft,
  type EnergyUnit,
  type FoodEntry,
  type LabelEntryDraft,
  type PreparationState,
} from '@ritm/domain-food';
import { parseDecimalRo, type Decimal } from '@ritm/shared/decimal';
import { parseCivilDate, type CivilDate } from '@ritm/shared/time';
import { AppText, Button, Checkbox, ChoiceGroup, Screen, StatusBanner, TextField } from '@ritm/ui-native';
import { useState } from 'react';
import { pendingKey } from '../../platform/journal.ts';
import { useJournalContext } from '../journal-context.ts';
import { foodRoutes } from '../routes.ts';
import {
  BASIS_KEY,
  BASIS_MEASURE,
  energyText,
  MEASURE_KEY,
  PREP_KEY,
  UNIT_KEY,
  type PortionMeasure,
} from './shared.ts';
import { useSave } from './use-save.ts';

/** The fields the model's validation reports (the model's own `FoodField`, which its index does not export). */
type FoodField = Extract<ReturnType<typeof validateFoodEntryInput>, { ok: false }>['error'][number]['field'];

const UNITS: ReadonlyArray<EnergyUnit> = ['kcal', 'kJ'];
const BASES: ReadonlyArray<Basis> = ['per_100_g', 'per_100_ml', 'per_serving'];
const PREPS: ReadonlyArray<PreparationState> = ['not_stated', 'as_sold', 'prepared'];
const MEASURES: ReadonlyArray<PortionMeasure> = ['g', 'mL', 'serving'];

const decimalOf = (raw: string): Decimal | null => {
  const parsed = parseDecimalRo(raw);
  return parsed.ok ? parsed.value : null;
};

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
                    ? 'food.form.needGrams'
                    : decimalOf('portionQuantity' in draft ? draft.portionQuantity : '') === null
                      ? 'form.number'
                      : 'food.form.portionPositive'
                  : 'error.generic';
  }
  return out;
}

export function FoodEntryScreen({ mode, date }: { mode: 'label' | 'energy'; date: CivilDate | null }) {
  const { accountId, online, today, zone } = useJournalContext();
  const journalDate = date ?? today;
  const [openedAt] = useState(() => Date.now());
  const [label, setLabel] = useState<LabelEntryDraft>({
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
    entryZone: zone,
    copiedFrom: null,
  });
  const [energy, setEnergy] = useState<EnergyOnlyDraft>({
    route: 'energy_only',
    foodName: '',
    labelEnergyValue: '',
    energyUnit: null,
    wholePortionConfirmed: false,
    journalDate,
    entryZone: zone,
  });
  const [showAll, setShowAll] = useState(false);
  const [blocked, setBlocked] = useState<MessageKey | null>(null);
  const cycle = useSave<FoodEntry>((saved) => {
    foodRoutes.day(saved.journalDate);
  });

  if (accountId === null) return null;
  const isLabel = mode === 'label';
  const draft = isLabel ? label : energy;
  const problems = problemMessages(draft);
  const update = (next: Partial<LabelEntryDraft> & Partial<EnergyOnlyDraft>) => {
    setBlocked(null);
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
  const preview =
    isLabel && portion.ok && label.energyUnit !== null && !problems.portionQuantity && !problems.preparationState
      ? energyText(portion.value, label.energyUnit)
      : null;

  const onSave = () => {
    if (!online) return setBlocked('error.offlineWrite');
    const checked = validateFoodEntryInput(draft, { elapsedMs: Math.max(0, Date.now() - openedAt) });
    if (!checked.ok) {
      setShowAll(true);
      const first = Object.values(problems)[0];
      return setBlocked(first ?? 'error.generic');
    }
    const input = checked.value;
    cycle.save(
      (operationId) => foodData.saveFoodEntry(input, { operationId, accountId }),
      pendingKey(accountId, 'food_save_entry', 'new'),
      input,
    );
  };

  const dateProblem = parseCivilDate(draft.journalDate).ok ? undefined : t('error.generic');
  return (
    <Screen scroll>
      <Button variant="secondary" label={t('action.back')} onPress={foodRoutes.back} />
      <AppText variant="title">{t(isLabel ? 'food.form.title.new' : 'food.energy.title')}</AppText>
      <TextField
        label={t('food.form.name')}
        value={draft.foodName}
        editable={!cycle.locked}
        onChangeText={(foodName) => update({ foodName })}
      />
      <TextField
        label={t(isLabel ? 'food.form.value' : 'food.energy.value')}
        value={draft.labelEnergyValue}
        keyboardType="decimal-pad"
        editable={!cycle.locked}
        onChangeText={(labelEnergyValue) => update({ labelEnergyValue })}
        {...errorProp('labelEnergyValue')}
      />
      <ChoiceGroup
        legend={t('food.form.unit')}
        value={draft.energyUnit}
        options={UNITS.map((u) => ({ value: u, label: t(UNIT_KEY[u]) }))}
        disabled={cycle.locked}
        onChange={(energyUnit) => update({ energyUnit })}
        {...errorProp('energyUnit')}
      />
      {isLabel ? (
        <>
          <ChoiceGroup
            legend={t('food.form.basis')}
            value={label.basis}
            options={BASES.map((b) => ({ value: b, label: t(BASIS_KEY[b]) }))}
            disabled={cycle.locked}
            onChange={(basis) => update({ basis })}
            {...errorProp('basis')}
          />
          <ChoiceGroup
            legend={t('food.form.prep')}
            value={label.preparationState}
            options={PREPS.map((p) => ({ value: p, label: t(PREP_KEY[p]) }))}
            disabled={cycle.locked}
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
            editable={!cycle.locked}
            onChangeText={(portionQuantity) => update({ portionQuantity })}
            {...errorProp('portionQuantity')}
          />
          <ChoiceGroup
            legend={t('food.form.measure')}
            value={measure}
            options={MEASURES.map((m) => ({ value: m, label: t(MEASURE_KEY[m]) }))}
            disabled={cycle.locked}
            onChange={(portionMeasure) => update({ portionMeasure })}
          />
          {label.preparationState === 'as_sold' ? (
            <Checkbox
              label={t('food.form.weighedPrepared')}
              checked={label.weighedPrepared}
              disabled={cycle.locked}
              onChange={(weighedPrepared) => update({ weighedPrepared })}
            />
          ) : null}
          <AppText variant="caption" color="muted">
            {t('food.form.preview')}
          </AppText>
          <AppText accessibilityLiveRegion="polite">{preview ?? t('food.form.previewEmpty')}</AppText>
        </>
      ) : (
        <Checkbox
          label={t('food.energy.confirm')}
          checked={energy.wholePortionConfirmed}
          disabled={cycle.locked}
          onChange={(wholePortionConfirmed) => update({ wholePortionConfirmed })}
          {...errorProp('wholePortionConfirmed')}
        />
      )}
      {dateProblem ? <StatusBanner tone="error" message={dateProblem} /> : null}
      {blocked ? <StatusBanner tone="error" message={t(blocked)} /> : null}
      {cycle.state.kind === 'error' ? <StatusBanner tone="error" message={t(cycle.state.messageKey)} /> : null}
      {cycle.state.kind === 'saving' ? <StatusBanner message={t('state.saving')} /> : null}
      {cycle.state.kind === 'unconfirmed' ? (
        <>
          <StatusBanner message={t('food.form.unconfirmed')} />
          <Button label={t('action.retry')} onPress={cycle.retry} />
        </>
      ) : (
        <Button label={t('food.form.save')} disabled={cycle.state.kind === 'saving'} onPress={onSave} />
      )}
    </Screen>
  );
}
