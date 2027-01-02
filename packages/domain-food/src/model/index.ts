export type {
  Basis,
  DayTotalLine,
  DayTotals,
  EnergyOnlyInput,
  EnergyUnit,
  FoodEntry,
  FoodEntryInput,
  FoodEntryRevision,
  FoodError,
  FoodField,
  LabelEntryInput,
  PortionMeasure,
  PreparationState,
} from './types.ts';
export { addDecimals, compareDecimals, multiplyDecimals } from '@reps/shared/decimal';
export { computePortionEnergy, formatDayTotals, formatEnergy, roundHalfAwayFromZero } from './energy.ts';
export {
  BASIS_MEASURE,
  readDecimal,
  validateFoodEntryInput,
  type EnergyOnlyDraft,
  type FoodEntryDraft,
  type LabelEntryDraft,
} from './validate.ts';
export { draftFromEntry, macrosOnBasis, prefillCopy, type CopyDraft } from './prefill-copy.ts';
export { fastDuration, type Fast, type FastError } from './fasting.ts';
export { entryDetails, entryTime, type EntryDetails, type EntryDetailsDraft } from './entry-details.ts';
export {
  MAX_MEAL_SLOTS,
  mealDraft,
  mealRowProblem,
  mealSlotsInput,
  removedMeals,
  slotRevision,
  validateMealSlot,
  type MealDraft,
  type MealRow,
  type MealSlot,
  type MealSlotList,
} from './meal-slot.ts';
export {
  validateWaterAmount,
  WATER_QUICK_ML,
  type WaterDay,
  type WaterEntry,
  type WaterEntryInput,
  type WaterError,
} from './water.ts';
export { formatAmount } from './amount.ts';
export {
  MACRO_KEYS,
  macroSummary,
  type DayMacroLine,
  type DayMacros,
  type MacroKey,
  type MacroSummaryLine,
} from './totals.ts';
export {
  NUTRIENT_KEYS,
  NUTRIENT_UNIT,
  perBasisField,
  type DayNutrientLine,
  type DayNutrients,
  type NutrientDraft,
  type NutrientKey,
  type NutrientUnit,
  PER_BASIS_FIELDS,
} from './nutrients.ts';
export {
  goalProgress,
  resolveGoal,
  validateGoalInput,
  type FoodGoal,
  type GoalDraft,
  type GoalEnergy,
  type GoalError,
  type GoalField,
  type GoalInput,
} from './goals.ts';
export {
  resolveTarget,
  targetUnit,
  TARGET_NUTRIENTS,
  validateTargetInput,
  weekdayOf,
  type NutrientTarget,
  type TargetDraft,
  type TargetError,
  type TargetField,
  type TargetInput,
  type TargetNutrient,
  type TargetUnit,
  type Weekday,
} from './targets.ts';
export {
  MACRO_ENERGY_FACTORS,
  macroBreakdown,
  type EnergyFactors,
  type MacroBreakdown,
  type MacroShare,
  type NoShareReason,
} from './breakdown.ts';
export { addRepeatDate, REPEAT_MAX_DATES, type RepeatDateProblem } from './repeat.ts';
export { analyseNutrients, type AnalysisError, type NutrientTotal } from './analysis.ts';
export {
  composeNutritionReport,
  dailyMacroAverages,
  dailyEnergyAverages,
  macroPeriodTotals,
  type NutritionReport,
  type NutritionReportResult,
  type ReportDay,
  type ReportError,
  type ReportInput,
} from './report.ts';
export {
  savedMealLineFromEntry,
  savedMealTotals,
  type SavedMeal,
  type SavedMealError,
  type SavedMealInput,
  type SavedMealInvalid,
  type SavedMealLine,
  type SavedMealLineInput,
  type SavedMealTotal,
} from './saved-meal.ts';
export {
  isDueOn,
  offeredSuggestions,
  suggestionsFor,
  validateRoutineItem,
  type RoutineItem,
  type RoutineItemDraft,
  type RoutineItemProblems,
  type RoutineItemValues,
  type Suggestion,
  type SuggestionState,
  type SuggestionStatus,
} from './suggestions.ts';
export {
  dayNetCarbs,
  entryNetCarbs,
  netCarbs,
  type DayNetCarbs,
  type NetCarbs,
  type NetCarbsError,
} from './net-carbs.ts';
export { validateCode, type CodeError } from './gtin.ts';
export {
  remainingBudget,
  weekStartOf,
  type BudgetError,
  type BudgetRemaining,
  type WeekBudget,
  type WeekProgress,
  type WeekSubtotal,
} from './budget.ts';
export {
  personalFoodPortion,
  validatePersonalFood,
  type PersonalFoodBasis,
  type PersonalFoodCode,
  type PersonalFoodDraft,
  type PersonalFoodField,
  type PersonalFoodMessageKey,
  type PersonalFoodPortion,
  type PersonalFoodProblem,
  type PersonalFoodValues,
} from './personal-food.ts';
export {
  servingPortion,
  validateServing,
  type ServingCode,
  type ServingDraft,
  type ServingField,
  type ServingMessageKey,
  type ServingProblem,
  type ServingValues,
} from './serving.ts';
export {
  MEAL_IDEAS_EMPTY_KEY,
  mealIdeasMessageKey,
  mealIdeasResult,
  type MealIdea,
  type MealIdeaIngredient,
  type MealIdeasError,
  type MealIdeasFound,
  type MealIdeasMessageKey,
  type MealIdeasNone,
  type MealIdeasRequest,
  type MealIdeasResult,
  type UnitMismatch,
} from './ideas.ts';
export {
  mealTargetProgress,
  resolveMealTarget,
  validateMealTargetInput,
  type MealTargetDraft,
  type MealTarget,
  type MealTargetError,
  type MealTargetField,
  type MealTargetInput,
} from './meal-targets.ts';
export {
  dayStory,
  mealStory,
  STORY_FIELDS,
  storyExclusions,
  type StoryContent,
  type StoryField,
  type StoryItem,
} from './story.ts';
export {
  CATALOG_PAGE,
  CATALOG_QUERY_MAX_LENGTH,
  catalogQueryProblem,
  catalogDraft,
  type CatalogAllergen,
  type CatalogFacts,
  type CatalogProduct,
  type CatalogExtras,
  type CatalogImage,
  type FoodCategory,
  type MicronutrientKey,
  MICRONUTRIENT_KEYS,
  licenceUrl,
  nutrientsOnBasis,
  portionText,
  type CatalogSource,
} from './catalog.ts';
export { nutriScore, type NutriScore, type NutriScoreGrade } from './nutriscore.ts';
export { resolveScannedCode, type ScanResult } from './barcode.ts';
export {
  CATALOG_ISSUE_MAX_DESCRIPTION,
  CATALOG_ISSUE_MAX_PHOTO_BYTES,
  CATALOG_ISSUE_PHOTO_TYPES,
  prepareCatalogIssue,
  type CatalogIssueCode,
  type CatalogIssueDraft,
  type CatalogIssueField,
  type CatalogIssueMessageKey,
  type CatalogIssueProblem,
  type CatalogIssueReport,
  type ReportPhoto,
} from './catalog-issue.ts';
export {
  COMPARED_FIELDS,
  compareFoods,
  type ComparableFood,
  type ComparedField,
  type FieldDifference,
} from './compare.ts';
export { trendOf, type TargetDistance, type Trend, type TrendDay, type TrendPoint } from './trends.ts';
export {
  generatePlanFromGoal,
  PLAN_FAT_PLACES,
  type GoalPlanError,
  type GoalPlanInput,
  generatePlan,
  draftToPlanInput,
  type DraftChoices,
  type DraftSaveError,
  type DayType,
  type DraftPlan,
  type PlanDay,
  type PlanDayTarget,
  type PlanError,
  type PlanInput,
  type PlanRecipe,
} from './plan-generator.ts';
export {
  applyPlanVariant,
  THREE_MEAL_TIMES,
  type MealTimes,
  type PlanVariant,
  type PlanVariantError,
  type VariantPlanInput,
} from './plan-variant.ts';
export {
  recipeTotals,
  roundOnce,
  validateRecipe,
  type RecipeAmount,
  type RecipeDraft,
  type RecipeField,
  type RecipeFood,
  type RecipeLine,
  type RecipeProblem,
  type RecipeTotals,
  type RecipeValues,
} from './recipe.ts';
// Grocery list (Task 166, C-FO-90 to C-FO-92).
export type { GroceryBuild, GroceryError, GroceryItem, GroceryList, GrocerySave, GroceryUnit } from './grocery.ts';
export { isDayReviewed, type DayReview } from './day-review.ts';
export {
  isActiveMealPlan,
  isPlannedSlot,
  planDate,
  planDates,
  type ActiveMealPlan,
  type DraftMealPlan,
  type MealPlan,
  type MealPlanError,
  type MealPlanInput,
  type MealPlanItem,
  type MealPlanItemInput,
  type MealPlanItemRef,
  type MealPlanRef,
  type MealPlanSource,
  type PlannedSlot,
} from './plan.ts';
// Day checklist (Task 447).
export {
  orderPlanDayItems,
  PLAN_DAY_KINDS,
  PLAN_DAY_LABEL_MAX,
  togglePlanDayItem,
  validatePlanDayLabel,
  type PlanDayError,
  type PlanDayField,
  type PlanDayItem,
  type PlanDayItemRef,
  type PlanDayItemState,
  type PlanDayLabelChange,
  type PlanDayKind,
  type PlanDayNewItem,
  type PlanDayStateChange,
} from './plan-day.ts';
// Prep session (Task 178, F-114).
export {
  buildPrepSession,
  type PrepBatch,
  type PrepError,
  type PrepRead,
  type PrepSession,
  type PrepStep,
  type PrepTask,
} from './prep.ts';
export { parseIngredientLines, type LineFood, type ProposedLine } from './recipe-lines.ts';

export {
  clockText,
  MAX_STEP_TEXT,
  MAX_STEPS,
  secondsLeft,
  stepProblem,
  stepsInput,
  type StepProblem,
  type StepRow,
} from './prep.ts';
export { weekPlan } from './plan.ts';
export { sparklineLines, type SparklinePoint } from './trends.ts';
export {
  hasCatalogAmount,
  micronutrientTotals,
  parseAge,
  referenceAnswer,
  REFERENCE_NUTRIENTS,
  REFERENCE_SOURCE,
  type MicronutrientTotal,
  type ProductMicronutrients,
  type ReferenceAnswer,
  type ReferenceCaveat,
  type ReferenceNutrient,
  type ReferenceProfile,
  type ReferenceRow,
  type ReferenceSex,
} from './reference.ts';
