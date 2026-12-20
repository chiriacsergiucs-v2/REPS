// Text and error helpers shared by the food screens: every visible string goes through t() (QG-07, ADR-014), every
// number through the model's formatters (BR-006) or Intl in ro-RO.
import { formatCivilDate, LOCALE, t, type MessageKey } from '@reps/i18n';
import type { CommandError } from '@reps/backend';
import type { Decimal } from '@reps/shared/decimal';
import type { AccountId, Uuid } from '@reps/shared/ids';
import { parseCivilDate, type CivilDate, type IanaZone, type Instant } from '@reps/shared/time';
import {
  type Basis,
  type EnergyUnit,
  type FoodEntry,
  type FoodError,
  formatEnergy,
  type PortionMeasure,
  type PreparationState,
  readDecimal,
  type TargetNutrient,
  type TargetUnit,
  type Weekday,
} from '@reps/domain-food/model';
import type { FoodData } from '@reps/domain-food/data';

/** In-app paths of the food routes, built by src/app from its route constants (UI-D02). */
export interface FoodNav {
  day(date: CivilDate): string;
  entry(id: Uuid): string;
  edit(id: Uuid): string;
  add(params?: { date?: CivilDate; copy?: Uuid; replace?: Uuid }): string;
  energy(date?: CivilDate): string;
  /** SCR-066 Saved meals (RT-42), opened on a day. */
  meals(date?: CivilDate): string;
  /** SCR-068 Routine items (RT-44), opened on an item. */
  routines(itemId?: Uuid): string;
  /** SCR-056 Goals and targets (RT-32). */
  goals(): string;
  /** The href of an in-app path. */
  href(path: string): string;
  go(path: string, options?: { replace?: boolean }): void;
  /** UI-D22: back to `parent` when it is the previous entry, else replace with it. */
  back(parent: string): void;
}

/** What every food screen gets from the shell. */
export interface FoodContext {
  data: FoodData;
  accountId: AccountId;
  nav: FoodNav;
  /** The device's calendar date when the screen opened (D-306) and its zone. */
  today: CivilDate;
  zone: IanaZone;
  online: boolean;
  /** The app clock (the fasting timer reads it; tests move it). */
  now(): Instant;
}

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

export const NUTRIENT_LABEL: Record<TargetNutrient, MessageKey> = {
  fibre: 'food.nutrient.fibre',
  sugars: 'food.nutrient.sugars',
  salt: 'food.nutrient.salt',
  saturatedFat: 'food.nutrient.saturatedFat',
  cholesterol: 'food.nutrient.cholesterol',
  sodium: 'food.nutrient.sodium',
  water: 'food.nutrient.water',
};
export const AMOUNT_UNIT_KEY: Record<TargetUnit, MessageKey> = {
  g: 'food.measure.g',
  mg: 'food.unit.mg',
  ml: 'food.measure.ml',
};
export const WEEKDAY_KEY: Record<Weekday, MessageKey> = {
  1: 'food.weekday.1',
  2: 'food.weekday.2',
  3: 'food.weekday.3',
  4: 'food.weekday.4',
  5: 'food.weekday.5',
  6: 'food.weekday.6',
  7: 'food.weekday.7',
};

/** "90 kcal": the unrounded E rounded once for display (BR-006). */
export const energyText = (value: Decimal, unit: EnergyUnit): string => `${formatEnergy(value)} ${t(UNIT_KEY[unit])}`;

const decimalFormat = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 20 });
/** A stored input exactly as entered, in ro-RO notation ("1,5"). */
export const decimalText = (value: Decimal): string => decimalFormat.format(value as Intl.StringNumericLiteral);

/** "150 g" — the portion in its measure. */
export function portionText(entry: FoodEntry): string | null {
  if (entry.portionQuantity === null || entry.portionMeasure === null) return null;
  return `${decimalText(entry.portionQuantity)} ${t(MEASURE_KEY[entry.portionMeasure])}`;
}

export const entryName = (entry: FoodEntry): string => entry.foodName ?? t('food.entry.unnamed');

/** "{n} intrare | {n} intrări | {n} de intrări" (Intl.PluralRules ro: one, few, other). */
const plurals = new Intl.PluralRules(LOCALE);
export function entriesText(count: number): string {
  const [one = '', few = '', other = ''] = t('food.entries', { n: String(count) }).split(' | ');
  const category = plurals.select(count);
  return category === 'one' ? one : category === 'few' ? few : other;
}

/** "7 dec." without the year when the date is in the current year, else "7 dec. 2025" (screens.md formatting bullet and Revision 2026-12-13; G-029). */
export const shortDate = (date: CivilDate, today: CivilDate): string =>
  formatCivilDate(date, date.slice(0, 4) === today.slice(0, 4) ? 'dayMonth' : 'short');

/** A server instant as local date and time in the entry's zone, e.g. "8 dec. 2026, 00:15". */
export const instantText = (instant: Instant, zone: IanaZone): string =>
  new Intl.DateTimeFormat(LOCALE, { timeZone: zone, dateStyle: 'medium', timeStyle: 'short' }).format(
    new Date(instant),
  );

/** The message of a value field: empty or not a number, else negative (BR-001). */
export const valueMessage = (raw: string): MessageKey =>
  readDecimal(raw) === null ? 'form.number' : 'form.notNegative';

/** The message of a portion field (BR-001, BR-004). */
export function portionMessage(raw: string, code: string, basis: Basis | null): MessageKey {
  if (code === 'measure_mismatch') {
    return basis === 'per_100_ml'
      ? 'food.form.needMl'
      : basis === 'per_serving'
        ? 'food.form.needServings'
        : 'food.form.needGrams';
  }
  return readDecimal(raw) === null ? 'form.number' : 'food.form.portionPositive';
}

/**
 * The food message of the command errors every write shares (offline, unconfirmed, unauthenticated, consent required),
 * or null for a kind the screen maps itself. Each screen's mapper asks this first, so the copies cannot disagree.
 */
export function baseCommandMessage(error: { kind: string }): MessageKey | null {
  switch (error.kind) {
    case 'offline':
      return 'error.offlineWrite';
    case 'unconfirmed':
      return 'food.form.unconfirmed';
    case 'unauthenticated':
      return 'auth.expired';
    case 'consent_required':
      return 'consent.required';
    default:
      return null;
  }
}

/** The message a failed command shows next to its control (screens.md › States; QG-15). */
export function commandMessage(error: CommandError<FoodError>): MessageKey {
  const base = baseCommandMessage(error);
  if (base) return base;
  switch (error.kind) {
    case 'not_found':
      return 'food.detail.missing';
    case 'stale_revision':
      return 'conflict.title';
    case 'invalid':
      return invalidMessage(error.field, error.code);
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

/** Elapsed milliseconds since the form opened, measured on the device (AC-F014-07, D-421). */
export const elapsedSince = (openedAt: number): number => Math.max(0, Math.round(performance.now() - openedAt));

/** The draft's journal date when it is a calendar date, else `fallback` (the day a form returns to). */
export function dateOr(raw: string, fallback: CivilDate): CivilDate {
  const parsed = parseCivilDate(raw);
  return parsed.ok ? parsed.value : fallback;
}

export { afterDialogClosed } from '../../../ui-kit/index.ts';
