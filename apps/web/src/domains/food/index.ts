// food web composition (ADR-032, Task 704b): the platform-neutral model and data come from @reps/domain-food; the screens
// stay here (apps/web/src/domains/food/ui). Other areas reach food only through this file (EN-3).
export * from '@reps/domain-food';
export {
  ClientFoodDayScreen,
  EnergyOnlyScreen,
  FastingSection,
  FoodDayScreen,
  FoodDaySummary,
  GoalProgress,
  GoalSection,
  GoalsScreen,
  NutrientFields,
  NutrientTotals,
  TargetProgress,
  TargetsSection,
  TrainerGoalForm,
  FoodEntryScreen,
  LabelEntryScreen,
  WaterSection,
  type FoodContext,
  type FoodNav,
  type GoalsScreenProps,
  type LabelEntryMode,
  type NutrientFieldsProps,
  type TrainerGoalFormProps,
} from './ui/index.ts';
