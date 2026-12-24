// food types (contracts.md §2.4; F-006, F-014, F-017, F-032, F-033). Every value is the client's label input (D-301,
// D-302); decimals are canonical strings (D-408) and E is kept unrounded (BR-006).
import type { Decimal } from '@reps/shared/decimal';
import type { CommonCommandError, Invalid, NotFound, StaleRevision } from '@reps/shared/errors';
import type { AccountId, Uuid } from '@reps/shared/ids';
import type { CivilDate, IanaZone, Instant } from '@reps/shared/time';
import type { NutrientKey } from './nutrients.ts';

export type EnergyUnit = 'kcal' | 'kJ';
export type Basis = 'per_100_g' | 'per_100_ml' | 'per_serving';
export type PreparationState = 'as_sold' | 'prepared' | 'not_stated';
/** The measure a portion is entered in; the label's measure follows from its basis (BR-004, D-304). */
export type PortionMeasure = 'g' | 'mL' | 'serving';

export type LabelEntryInput = {
  route: 'manual' | 'copy' | 'catalog';
  /** Required with route `catalog`: the product whose values the person confirmed. */
  catalogProductId?: Uuid;
  /** The caller's own food or recipe the values came from, at most one, with route `manual` (ADR-051). */
  personalFoodId?: Uuid;
  recipeId?: Uuid;
  foodName?: string;
  labelEnergyValue: Decimal;
  energyUnit: EnergyUnit;
  basis: Basis;
  preparationState: PreparationState;
  portionPreparationState: PreparationState;
  portionQuantity: Decimal;
  /** The measure the portion was typed in; the server refuses a mismatch as the model does (BR-004, T-057). */
  portionMeasure: PortionMeasure;
  proteinPerBasis?: Decimal;
  fatPerBasis?: Decimal;
  carbohydratePerBasis?: Decimal;
  /** Optional nutrient values per basis (F-094): g for fibre, sugars, salt and saturated fat; mg for cholesterol and sodium. */
  fibrePerBasis?: Decimal;
  sugarsPerBasis?: Decimal;
  saltPerBasis?: Decimal;
  saturatedFatPerBasis?: Decimal;
  cholesterolPerBasis?: Decimal;
  sodiumPerBasis?: Decimal;
  journalDate: CivilDate;
  entryZone: IanaZone;
  copiedFrom?: Uuid;
  elapsedMs?: number;
};
export type EnergyOnlyInput = {
  route: 'energy_only';
  foodName?: string;
  labelEnergyValue: Decimal;
  energyUnit: EnergyUnit;
  basis: 'whole_portion';
  wholePortionConfirmed: true;
  journalDate: CivilDate;
  entryZone: IanaZone;
  elapsedMs?: number;
};
export type FoodEntryInput = LabelEntryInput | EnergyOnlyInput;

/** Meal slot and entry time (ADR-036): a key left out keeps the stored value, null clears it. */
export type FoodEntryRevision = FoodEntryInput & { mealSlotId?: Uuid | null; eatenAt?: Instant | null };

export type FoodEntry = {
  id: Uuid;
  clientId: AccountId;
  route: FoodEntryInput['route'];
  /** Present only on a `catalog` entry whose product is still in the catalog. */
  catalogProductId?: Uuid;
  /** Present only while the entry holds the values of that food or recipe (ADR-051). */
  personalFoodId?: Uuid;
  recipeId?: Uuid;
  foodName: string | null;
  labelEnergyValue: Decimal;
  energyUnit: EnergyUnit;
  basis: Basis | 'whole_portion';
  preparationState: PreparationState | null;
  portionQuantity: Decimal | null;
  portionMeasure: PortionMeasure | null;
  /** Unrounded E (BR-006). */
  energyValue: Decimal;
  /** null = unknown, never 0 (BR-008). */
  proteinPerBasis: Decimal | null;
  fatPerBasis: Decimal | null;
  carbohydratePerBasis: Decimal | null;
  /** null = not entered, never 0 (AC-F094-02). */
  fibrePerBasis: Decimal | null;
  sugarsPerBasis: Decimal | null;
  saltPerBasis: Decimal | null;
  saturatedFatPerBasis: Decimal | null;
  cholesterolPerBasis: Decimal | null;
  sodiumPerBasis: Decimal | null;
  /** The owner's meal slot (ADR-036); null or absent = none. The trainer read does not return it. */
  mealSlotId?: Uuid | null;
  /** When it was eaten (ADR-036); it never changes the journal date by itself. */
  eatenAt?: Instant | null;
  journalDate: CivilDate;
  entryZone: IanaZone;
  copiedFrom: Uuid | null;
  /** The detailed entry that replaced this energy-only entry (BR-013). */
  replacedBy: Uuid | null;
  recordedAt: Instant;
  updatedAt: Instant | null;
  deletedAt: Instant | null;
  revision: number;
};

export type FoodField =
  | 'labelEnergyValue'
  | 'energyUnit'
  | 'basis'
  | 'portionQuantity'
  | 'preparationState'
  | 'wholePortionConfirmed'
  | 'journalDate'
  | 'entryZone'
  | 'mealSlotId'
  | 'eatenAt'
  | NutrientKey;
export type FoodInvalidCode =
  | 'required'
  | 'required_non_negative'
  | 'positive'
  | 'non_negative'
  | 'measure_mismatch'
  | 'prepared_value_required'
  | 'unknown_zone'
  | 'unknown'
  | 'bad_time'
  | 'replaced';
export type FoodError =
  Invalid<FoodField | 'route' | 'macros' | 'baseRevision'> | NotFound | StaleRevision<FoodEntry> | CommonCommandError;

export type DayTotals = {
  journalDate: CivilDate;
  lines: { unit: EnergyUnit; totalUnrounded: Decimal; entryCount: number }[];
};
/** `[]` = "No entries" (BR-012). */
export type DayTotalLine = { unit: EnergyUnit; displayTotal: string; entryCount: number };

/** The cost scale of a recipe (Question 104). */
export type CostLevel = 'cheap' | 'medium' | 'expensive';
