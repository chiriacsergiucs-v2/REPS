// Text and error helpers shared by the food screens: every visible string goes through t() (QG-07, ADR-014), every
// number through the model's formatters (BR-006) or Intl in ro-RO.
import * as keys from '@reps/i18n/food-keys';
import { baseCommandMessage, measuredAmount } from '@reps/i18n/food-keys';
import { LOCALE, shortDate, t, type MessageKey } from '@reps/i18n';
import type { AccountId, Uuid } from '@reps/shared/ids';
import { parseCivilDate, type CivilDate, type IanaZone, type Instant } from '@reps/shared/time';
import {
  type Basis,
  type EnergyUnit,
  type FoodEntry,
  type PortionMeasure,
  type PreparationState,
  readDecimal,
  type TargetNutrient,
  type TargetUnit,
  type Weekday,
} from '@reps/domain-food/model';
import type { FoodData } from '@reps/domain-food/data';
import { decimalText, energyText } from '@reps/app-core/food';

export { commandMessage, entriesText } from '@reps/app-core/food';
export { decimalText, energyText };

/** In-app paths of the food routes, built by src/app from its route constants (UI-D02). */
export interface FoodNav {
  day(date: CivilDate): string;
  entry(id: Uuid): string;
  edit(id: Uuid): string;
  add(params?: { date?: CivilDate; copy?: Uuid; replace?: Uuid; meal?: Uuid }): string;
  energy(date?: CivilDate): string;
  /** SCR-116 Catalog search (RT-74) and SCR-071 Scan product (RT-75), for a day and a meal (F-038). */
  search(params?: { date?: CivilDate; meal?: Uuid }): string;
  scan(params?: { date?: CivilDate; meal?: Uuid }): string;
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

export const UNIT_KEY: Record<EnergyUnit, MessageKey> = keys.UNIT_KEY;
export const BASIS_KEY: Record<Basis, MessageKey> = keys.BASIS_KEY;
export const PREP_KEY: Record<PreparationState, MessageKey> = keys.PREP_KEY;
export const MEASURE_KEY: Record<PortionMeasure, MessageKey> = keys.MEASURE_KEY;

export const UNITS: ReadonlyArray<EnergyUnit> = ['kcal', 'kJ'];
export const BASES: ReadonlyArray<Basis> = ['per_100_g', 'per_100_ml', 'per_serving'];
export const mlFormat = new Intl.NumberFormat(LOCALE);

export const NUTRIENT_LABEL: Record<TargetNutrient, MessageKey> = keys.NUTRIENT_LABEL;
export const AMOUNT_UNIT_KEY: Record<TargetUnit, MessageKey> = keys.AMOUNT_UNIT_KEY;
export const WEEKDAY_KEY: Record<Weekday, MessageKey> = keys.WEEKDAY_KEY;

/** "150 g" — the portion in its measure. */
export function portionText(entry: FoodEntry): string | null {
  if (entry.portionQuantity === null || entry.portionMeasure === null) return null;
  return measuredAmount(decimalText(entry.portionQuantity), Number(entry.portionQuantity), entry.portionMeasure);
}

export const entryName = (entry: FoodEntry): string => entry.foodName ?? t('food.entry.unnamed');

export { shortDate };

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

export { baseCommandMessage };

/** Elapsed milliseconds since the form opened, measured on the device (AC-F014-07, D-421). */
export const elapsedSince = (openedAt: number): number => Math.max(0, Math.round(performance.now() - openedAt));

/** The draft's journal date when it is a calendar date, else `fallback` (the day a form returns to). */
export function dateOr(raw: string, fallback: CivilDate): CivilDate {
  const parsed = parseCivilDate(raw);
  return parsed.ok ? parsed.value : fallback;
}

export { afterDialogClosed } from '../../../ui-kit/index.ts';
