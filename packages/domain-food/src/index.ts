// @ritm/domain-food: the platform-neutral model and data of the food domain (ADR-032, Task 704b; source-only, no UI). Other
// areas reach it only through this index (EN-3); the web app adds the screens in apps/web/src/domains/food/index.ts.
export type {
  Basis,
  DayTotalLine,
  DayTotals,
  EnergyOnlyInput,
  EnergyUnit,
  FoodEntry,
  FoodEntryInput,
  FoodError,
  LabelEntryInput,
  PreparationState,
  Fast,
  FastError,
  WaterDay,
  WaterEntry,
  WaterEntryInput,
  WaterError,
} from './model/index.ts';
export {
  addDecimals,
  computePortionEnergy,
  fastDuration,
  formatDayTotals,
  formatEnergy,
  prefillCopy,
  validateFoodEntryInput,
  validateWaterAmount,
  WATER_QUICK_ML,
  type EnergyOnlyDraft,
  type FoodEntryDraft,
  type LabelEntryDraft,
} from './model/index.ts';
export {
  formatAmount,
  goalProgress,
  NUTRIENT_KEYS,
  resolveGoal,
  resolveTarget,
  validateGoalInput,
  validateTargetInput,
  type DayNutrients,
  type FoodGoal,
  type GoalInput,
  type NutrientKey,
  type NutrientTarget,
  type TargetInput,
} from './model/index.ts';
export { foodData, type FoodData, type FoodDay, type RepeatError } from './data/index.ts';
export { foodTrainerReads, type FoodTrainerReads } from './data/trainer.ts';
