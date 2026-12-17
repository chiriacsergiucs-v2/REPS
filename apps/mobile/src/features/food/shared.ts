// Text and error helpers shared by the native food screens: every visible string goes through t() (QG-07, ADR-014), every
// number through the model's formatters (BR-006) or Intl in ro-RO. The same rules as apps/web/src/domains/food/ui/shared.ts.
import { formatCivilDate, LOCALE, t, type MessageKey } from '@ritm/i18n';
import {
  formatEnergy,
  type Basis,
  type EnergyUnit,
  type FoodEntry,
  type FoodError,
  type PreparationState,
} from '@ritm/domain-food';
import type { Decimal } from '@ritm/shared/decimal';
import type { CivilDate } from '@ritm/shared/time';
import type { CommandError } from '../../platform/journal.ts';

export type PortionMeasure = 'g' | 'mL' | 'serving';

export const UNIT_KEY: Record<EnergyUnit, MessageKey> = { kcal: 'food.unit.kcal', kJ: 'food.unit.kJ' };
export const BASIS_KEY: Record<Basis, MessageKey> = {
  per_100_g: 'food.basis.per100g',
  per_100_ml: 'food.basis.per100ml',
  per_serving: 'food.basis.perServing',
};
export const PREP_KEY: Record<PreparationState, MessageKey> = {
  not_stated: 'food.prep.notStated',
  as_sold: 'food.prep.asSold',
  prepared: 'food.prep.prepared',
};
export const MEASURE_KEY: Record<PortionMeasure, MessageKey> = {
  g: 'food.measure.g',
  mL: 'food.measure.ml',
  serving: 'food.measure.servings',
};
/** The measure a label basis is in (BR-001, BR-004). */
export const BASIS_MEASURE: Record<Basis, PortionMeasure> = {
  per_100_g: 'g',
  per_100_ml: 'mL',
  per_serving: 'serving',
};

/** "90 kcal": the unrounded E rounded once for display (BR-006). */
export const energyText = (value: Decimal, unit: EnergyUnit): string => `${formatEnergy(value)} ${t(UNIT_KEY[unit])}`;

const decimalFormat = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 20 });
/** A stored input exactly as entered, in ro-RO notation ("1,5"). */
export const decimalText = (value: Decimal): string => decimalFormat.format(value as Intl.StringNumericLiteral);

/** "150 g": the portion in its measure. */
export function portionText(entry: FoodEntry): string | null {
  if (entry.portionQuantity === null || entry.portionMeasure === null) return null;
  return `${decimalText(entry.portionQuantity)} ${t(MEASURE_KEY[entry.portionMeasure])}`;
}

export const entryName = (entry: FoodEntry): string => entry.foodName ?? t('food.entry.unnamed');

const plurals = new Intl.PluralRules(LOCALE);
/** "{n} intrare | {n} intrări | {n} de intrări" (Intl.PluralRules ro: one, few, other). */
export function entriesText(count: number): string {
  const [one = '', few = '', other = ''] = t('food.entries', { n: String(count) }).split(' | ');
  const category = plurals.select(count);
  return category === 'one' ? one : category === 'few' ? few : other;
}

/** "7 dec." without the year when the date is in the current year, else "7 dec. 2025" (G-029). */
export const shortDate = (date: CivilDate, today: CivilDate): string =>
  formatCivilDate(date, date.slice(0, 4) === today.slice(0, 4) ? 'dayMonth' : 'short');

/** The message of a failed command next to its control (QG-15). */
export function commandMessage(error: CommandError<FoodError>): MessageKey {
  switch (error.kind) {
    case 'offline':
      return 'error.offlineWrite';
    case 'unconfirmed':
      return 'food.form.unconfirmed';
    case 'unauthenticated':
      return 'auth.expired';
    case 'not_found':
      return 'food.detail.missing';
    case 'stale_revision':
      return 'conflict.title';
    case 'invalid':
      return invalidMessage(error.field, error.code);
    case 'consent_required':
      return 'consent.required';
    default:
      return 'error.generic';
  }
}

function invalidMessage(field: string, code: string): MessageKey {
  if (field === 'labelEnergyValue') return code === 'required_non_negative' ? 'form.notNegative' : 'form.number';
  if (field === 'energyUnit') return 'food.form.unitRequired';
  if (field === 'basis') return 'food.form.basisRequired';
  if (field === 'portionQuantity')
    return code === 'measure_mismatch' ? 'food.form.needGrams' : 'food.form.portionPositive';
  if (field === 'preparationState') return 'food.form.needPrepared';
  if (field === 'wholePortionConfirmed') return 'food.energy.confirmHint';
  return 'error.generic';
}
