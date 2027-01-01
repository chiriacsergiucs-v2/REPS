// The adapters only the setup wizard uses. Their type stands apart from the wizard's code, so that `services.tsx` does
// not import it (EN-6: no import cycle).
import type { BodyData } from '../domains/body/index.ts';
import type { FoodMealSlots, FoodPlans, FoodPlanTemplates } from '../domains/food/index.ts';
import type { HealthData } from '../domains/health/index.ts';
import type {
  EquipmentTagServer,
  RoutineServer,
  ScheduleServer,
  searchExerciseCatalog,
  StrengthData,
} from '../domains/strength/index.ts';

/** The adapters only the wizard uses; absent in production (the backend ones), faked by tests. */
export type SetupClients = {
  body: Pick<BodyData, 'saveProfile'>;
  mealSlots: FoodMealSlots;
  planTemplates: FoodPlanTemplates;
  routines: Pick<RoutineServer, 'listRoutines' | 'saveRoutine'>;
  schedule: Pick<ScheduleServer, 'readWeekSchedule' | 'saveScheduleDay'>;
  places: Pick<EquipmentTagServer, 'locations' | 'createLocation' | 'setLocationEquipment'>;
  plans: Pick<FoodPlans, 'listPlans'>;
  catalog: typeof searchExerciseCatalog;
  equipment: Pick<StrengthData, 'equipment' | 'saveEquipment'>;
  cycle: Pick<HealthData, 'giveConsent'>;
};
