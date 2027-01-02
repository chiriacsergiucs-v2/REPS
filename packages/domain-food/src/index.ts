// @reps/domain-food: the platform-neutral model and data of the food domain (ADR-032, Task 704b; source-only, no UI). Other
// areas reach it only through this index (EN-3); the web app adds the screens in apps/web/src/domains/food/index.ts.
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
  LabelEntryInput,
  PreparationState,
  Fast,
  FastError,
  WaterDay,
  WaterEntry,
  WaterEntryInput,
  WaterError,
  FoodField,
  PortionMeasure,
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
  MACRO_KEYS,
  NUTRIENT_KEYS,
  PER_BASIS_FIELDS,
  resolveGoal,
  resolveTarget,
  validateGoalInput,
  validateTargetInput,
  type DayNutrients,
  type FoodGoal,
  type GoalField,
  type GoalInput,
  type NutrientKey,
  type NutrientTarget,
  type TargetField,
  type TargetInput,
} from './model/index.ts';
// Added for the native food screens (Task 745, Task 741): the model functions the web imports from the model entry.
export {
  addRepeatDate,
  BASIS_MEASURE,
  draftFromEntry,
  macrosOnBasis,
  macroBreakdown,
  macroSummary,
  NUTRIENT_UNIT,
  readDecimal,
  REPEAT_MAX_DATES,
  TARGET_NUTRIENTS,
  type DayMacros,
  type GoalError,
  type MacroBreakdown,
  type MacroKey,
  type MacroSummaryLine,
  type NutrientDraft,
  type RepeatDateProblem,
  type TargetDraft,
  type TargetError,
  type TargetNutrient,
  type TargetUnit,
  type Weekday,
} from './model/index.ts';
export { validateCode, type CodeError } from './model/index.ts';
export { foodData, type FoodData, type FoodDay, type RepeatError } from './data/index.ts';
export {
  analyseNutrients,
  composeNutritionReport,
  dailyMacroAverages,
  dailyEnergyAverages,
  macroPeriodTotals,
  type NutrientTotal,
  type NutritionReport,
  type NutritionReportResult,
  type ReportDay,
  type ReportError,
} from './model/index.ts';
export {
  enoughFoodData,
  foodSeriesReads,
  HISTORY_RANGES,
  type FoodSeriesReads,
  type HistoryRange,
  TREND_RANGES,
  type TrendRange,
  type SeriesDay,
  type SeriesReadError,
} from './data/series.ts';
export { foodWeekReads, type FoodWeekReads, type WeekTotals } from './data/week.ts';
export { foodTrainerReads, type FoodTrainerReads } from './data/trainer.ts';
export { foodSavedMeals, type FoodSavedMeals } from './data/saved-meals.ts';
export { entryDetails, entryTime, type EntryDetails, type EntryDetailsDraft } from './model/index.ts';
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
  type MealSlotList,
} from './model/index.ts';
export {
  foodMealSlots,
  readOrSeedMealSlots,
  type FoodMealSlots,
  type MealSlot,
  type MealSlotError,
  type MealSlotSet,
} from './data/meal-slots.ts';
export {
  foodPersonalFoods,
  type FoodPersonalFoods,
  type PersonalFood,
  type PersonalFoodError,
  type PersonalFoodInput,
} from './data/personal-foods.ts';
export {
  foodServings,
  type FoodServings,
  type Serving,
  type ServingError,
  type ServingInput,
} from './data/servings.ts';
export {
  foodBudget,
  type BudgetField,
  type BudgetInput,
  type BudgetReadError,
  type FoodBudgetData,
  type SavedBudget,
} from './data/budget.ts';
export {
  remainingBudget,
  weekStartOf,
  type BudgetError,
  type BudgetRemaining,
  type WeekBudget,
  type WeekProgress,
  type WeekSubtotal,
} from './model/index.ts';
export { foodSettings, type FoodSettings, type FoodSettingsData, type FoodSettingsError } from './data/settings.ts';
export {
  foodRoutineItems,
  type FoodRoutineItems,
  type RoutineItemError,
  type RoutineItemInput,
} from './data/routine-items.ts';
export {
  foodSuggestions,
  type FoodSuggestions,
  type RoutineSources,
  type SuggestionError,
} from './data/suggestions.ts';
export {
  dayNetCarbs,
  entryNetCarbs,
  isDueOn,
  netCarbs,
  offeredSuggestions,
  savedMealLineFromEntry,
  savedMealTotals,
  suggestionsFor,
  validateRoutineItem,
  type RoutineItemDraft,
  type RoutineItemProblems,
  type RoutineItemValues,
  type DayNetCarbs,
  type NetCarbs,
  type NetCarbsError,
  type RoutineItem,
  type SavedMeal,
  type SavedMealError,
  type SavedMealInput,
  type SavedMealLine,
  type SavedMealLineInput,
  type SavedMealTotal,
  type Suggestion,
  type SuggestionState,
  type SuggestionStatus,
} from './model/index.ts';
// Personal food model (Task 140, C-FO-60): the check of the form, the typed refusals with their message key ids and the
// portion energy.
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
} from './model/index.ts';
// Serving model (Task 194, C-FO-64): the check of the form, the typed refusals with their message key ids and the energy
// of one serving.
export {
  servingPortion,
  validateServing,
  type ServingCode,
  type ServingDraft,
  type ServingField,
  type ServingMessageKey,
  type ServingProblem,
  type ServingValues,
} from './model/index.ts';
// Meal ideas (Task 314, C-FO-63): the typed idea and result, the message key ids and the read over `food_meal_ideas`.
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
} from './model/index.ts';
export { mealIdeasReads, type MealIdeasReads } from './data/ideas.ts';
export {
  foodStorySettings,
  type FoodStorySettings,
  type StorySettings,
  type StorySettingsError,
} from './data/story-settings.ts';
export { createStoryController, type StoryChoice, type StoryController } from './data/story-controller.ts';
// Story image content (Task 472, F-137): the chosen values of a day or a meal.
export {
  dayStory,
  mealStory,
  STORY_FIELDS,
  storyExclusions,
  type StoryContent,
  type StoryField,
  type StoryItem,
} from './model/index.ts';
// Meal targets (Task 209, C-FO-69 to C-FO-71): the target of a slot, the slot total comparison and the owner's adapter.
export {
  mealTargetProgress,
  resolveMealTarget,
  validateMealTargetInput,
  type MealTargetDraft,
  type MealTarget,
  type MealTargetError,
  type MealTargetField,
  type MealTargetInput,
} from './model/index.ts';
export { foodMealTargets, type FoodMealTargets } from './data/meal-targets.ts';
// Catalog search and barcode lookup (Tasks 250 to 254, F-005, F-015): the product type, the scan result and the reads.
export {
  CATALOG_PAGE,
  CATALOG_QUERY_MAX_LENGTH,
  catalogQueryProblem,
  catalogDraft,
  nutriScore,
  type NutriScore,
  type NutriScoreGrade,
  resolveScannedCode,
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
  type ScanResult,
} from './model/index.ts';
export { catalogReads, toCatalogProduct, type CatalogReads } from './data/catalog.ts';
export {
  COMPARED_FIELDS,
  compareFoods,
  type ComparableFood,
  type ComparedField,
  type FieldDifference,
} from './model/index.ts';
// Favourites, ratings and the recent entries (Tasks 259, 263, 268).
export {
  foodFavourites,
  type Favourite,
  type FoodFavourites,
  type FoodMarkError,
  type FoodReference,
} from './data/favourites.ts';
export { foodRatings, RATING_VALUES, type FoodRatings, type Rating } from './data/ratings.ts';
export { foodRecent, type FoodRecent } from './data/recent.ts';
// Trend (Task 132, F-125): moving average, best and worst day over the daily series.
export { trendOf, type TargetDistance, type Trend, type TrendDay, type TrendPoint } from './model/index.ts';
export { readFoodTrend, type TrendMeasure, type TrendRequest } from './data/trends.ts';
// Weekly plan generator (Task 317, F-110): a draft week from typed targets, recipes and day types.
export {
  generatePlan,
  generatePlanFromGoal,
  PLAN_FAT_PLACES,
  type GoalPlanError,
  type GoalPlanInput,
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
} from './model/index.ts';
// Recipe model (Task 143, C-FO-65): the form check, the batch totals and the values of a weight of cooked food.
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
} from './model/index.ts';
// Recipe library adapter (Task 283, F-128).
export {
  foodLibrary,
  type CopyLibraryError,
  type FoodLibrary,
  type LibraryFilters,
  type LibraryRecipe,
} from './data/library.ts';
// Recipes adapter (Task 144, C-FO-65): the owner's recipes and the save command.
export {
  foodRecipes,
  type CostLevel,
  type FoodRecipes,
  type Recipe,
  type RecipeError,
  type RecipeInput,
  type RecipeSummary,
  type RecipeNutrition,
  type RecipePer100g,
} from './data/recipes.ts';
export { isDayReviewed, type DayReview } from './model/index.ts';
export {
  foodDayReviews,
  foodTrainerDayReviews,
  type DayReviewReadError,
  type FoodDayReviews,
  type FoodTrainerDayReviews,
} from './data/day-review.ts';
// Weekly meal plan (Task 171, C-FO-81, C-FO-82, C-FO-84): the model and the owner's adapter.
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
} from './model/index.ts';
export {
  foodPlans,
  foodPlanDiary,
  foodPlanTemplates,
  saveGeneratedDraft,
  type FoodPlanDiary,
  type FoodPlans,
  type FoodPlanTemplates,
  type PlanTemplate,
  type PlanItemEnergy,
  type SwapCandidate,
} from './data/plans.ts';
// Grocery list (Task 166, C-FO-90 to C-FO-93): the model and the owner's adapter.
export type {
  GroceryBuild,
  GroceryError,
  GroceryItem,
  GroceryList,
  GrocerySave,
  GroceryUnit,
} from './model/grocery.ts';
export { foodGrocery, type FoodGrocery } from './data/grocery.ts';
// Catalog issue adapter (Task 333, C-FO-48): photo upload, the report command and the owner's list.
export {
  foodCatalogIssues,
  type CatalogIssue,
  type CatalogIssueError,
  type FoodCatalogIssues,
  type UploadPhoto,
} from './data/catalog-issues.ts';
// Catalog issue report (Task 332, F-135): the limits, the checks and the photo preparation.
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
} from './model/index.ts';
// Prep session (Tasks 178, 179, 183; F-114, F-127): the model, the step write and the session read.
export {
  buildPrepSession,
  type PrepBatch,
  type PrepError,
  type PrepRead,
  type PrepSession,
  type PrepStep,
  type PrepTask,
} from './model/prep.ts';
export {
  foodPrep,
  type FoodPrep,
  type RecipeStepsError,
  type RecipeStepsInput,
  type RecipeStepsSaved,
} from './data/prep.ts';

export {
  clockText,
  MAX_STEPS,
  secondsLeft,
  sparklineLines,
  stepProblem,
  stepsInput,
  weekPlan,
  parseIngredientLines,
  type ProposedLine,
  type SparklinePoint,
  type StepProblem,
  type StepRow,
} from './model/index.ts';
export { readTrendSummary, type TrendSummary, type TrendSummaryPoints } from './data/trends.ts';
// Day vitamins and minerals and the EFSA reference values (Task 933).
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
} from './model/index.ts';
export { foodReferenceReads, type FoodReferenceReads } from './data/reference.ts';
// Day checklist (Task 447).
export { foodPlanDays, type FoodPlanDays } from './data/plan-days.ts';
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
} from './model/index.ts';
export {
  foodTemplates,
  type FoodTemplate,
  type FoodTemplateError,
  type FoodTemplateInput,
  type FoodTemplates,
  type FoodTemplateSend,
} from './data/templates.ts';
