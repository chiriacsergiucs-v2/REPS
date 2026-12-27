// Text and error helpers shared by the food screens: every visible string goes through t() (QG-07, ADR-014), every
// number through the model's formatters (BR-006) or Intl in ro-RO.
import { baseCommandMessage } from '@reps/i18n/food-keys';
import { shortDate, type MessageKey } from '@reps/i18n';
import type { AccountId, Uuid } from '@reps/shared/ids';
import type { CivilDate, IanaZone, Instant } from '@reps/shared/time';
import { type Basis, readDecimal } from '@reps/domain-food/model';
import type { FoodData } from '@reps/domain-food/data';

export {
  AMOUNT_UNIT_KEY,
  BASES,
  BASIS_KEY,
  commandMessage,
  dateOr,
  decimalText,
  energyText,
  entriesText,
  entryName,
  instantText,
  MEASURE_KEY,
  mlText,
  NUTRIENT_LABEL,
  portionText,
  PREP_KEY,
  ROUTE_KEY,
  UNIT_KEY,
  UNITS,
  WEEKDAY_KEY,
} from '@reps/app-core/food';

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

export { baseCommandMessage, shortDate };

/** Elapsed milliseconds since the form opened, measured on the device (AC-F014-07, D-421). */
export const elapsedSince = (openedAt: number): number => Math.max(0, Math.round(performance.now() - openedAt));

export { afterDialogClosed } from '../../../ui-kit/index.ts';
