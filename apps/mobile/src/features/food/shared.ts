// Text and error helpers shared by the native food screens: every visible string goes through t() (QG-07, ADR-014), every
// number through the model's formatters (BR-006) or Intl in ro-RO. The same rules as apps/web/src/domains/food/ui/shared.ts.
import * as keys from '@reps/i18n/food-keys';
import { measuredAmount } from '@reps/i18n/food-keys';
import { LOCALE, shortDate, t, type MessageKey } from '@reps/i18n';
import {
  type Basis,
  type EnergyUnit,
  type FoodEntry,
  type PortionMeasure,
  type PreparationState,
  type TargetNutrient,
  type TargetUnit,
  type Weekday,
} from '@reps/domain-food';
import { parseCivilDate, type CivilDate, type IanaZone, type Instant } from '@reps/shared/time';
import { decimalText, energyText } from '@reps/app-core/food';

export { commandMessage, entriesText } from '@reps/app-core/food';
export { decimalText, energyText };

export const UNITS: ReadonlyArray<EnergyUnit> = ['kcal', 'kJ'];
export const BASES: ReadonlyArray<Basis> = ['per_100_g', 'per_100_ml', 'per_serving'];
export const UNIT_KEY: Record<EnergyUnit, MessageKey> = keys.UNIT_KEY;
export const BASIS_KEY: Record<Basis, MessageKey> = keys.BASIS_KEY;
export const PREP_KEY: Record<PreparationState, MessageKey> = keys.PREP_KEY;
export const MEASURE_KEY: Record<PortionMeasure, MessageKey> = keys.MEASURE_KEY;

/** "150 g": the portion in its measure. */
export function portionText(entry: FoodEntry): string | null {
  if (entry.portionQuantity === null || entry.portionMeasure === null) return null;
  return measuredAmount(decimalText(entry.portionQuantity), Number(entry.portionQuantity), entry.portionMeasure);
}

/** The line under an entry's name: `before` (time and meal), the portion, the energy and the energy-only mark. */
export const entrySubtitle = (entry: FoodEntry, before: ReadonlyArray<string | null | undefined> = []): string =>
  [
    ...before,
    portionText(entry),
    energyText(entry.energyValue, entry.energyUnit),
    entry.route === 'energy_only' ? t('food.entry.energyOnly') : null,
  ]
    .filter(Boolean)
    .join(' · ');

export const entryName = (entry: FoodEntry): string => entry.foodName ?? t('food.entry.unnamed');

export { shortDate };

export const NUTRIENT_LABEL: Record<TargetNutrient, MessageKey> = keys.NUTRIENT_LABEL;
export const AMOUNT_UNIT_KEY: Record<TargetUnit, MessageKey> = keys.AMOUNT_UNIT_KEY;
export const WEEKDAY_KEY: Record<Weekday, MessageKey> = keys.WEEKDAY_KEY;

/** "3.500 ml": a whole number of millilitres in ro-RO (water totals and targets). */
export const mlText = (ml: number): string => new Intl.NumberFormat(LOCALE).format(ml);

/** A server instant as local date and time in the entry's zone, e.g. "8 dec. 2026, 00:15". */
export const instantText = (instant: Instant, zone: IanaZone): string =>
  new Intl.DateTimeFormat(LOCALE, { timeZone: zone, dateStyle: 'medium', timeStyle: 'short' }).format(
    new Date(instant),
  );

/** The draft's journal date when it is a calendar date, else `fallback` (the day a form returns to). */
export function dateOr(raw: string, fallback: CivilDate): CivilDate {
  const parsed = parseCivilDate(raw);
  return parsed.ok ? parsed.value : fallback;
}
