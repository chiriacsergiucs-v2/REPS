// What the setup wizard writes on confirm: the body profile and the ticked
// presets. Nothing that already exists is overwritten (a trainer's goals included); each preset runs on its own, and one
// that fails is named in the answer. Loaded with the wizard, so the adapters stay out of the start chunk (D-481).
import { t } from '@reps/i18n';
import { pendingKey, runWithPending, type CommandError } from '@reps/backend';
import { editablePreset } from '@reps/shared/dashboard-presets';
import { divideRounded, multiplyDecimals, type Decimal } from '@reps/shared/decimal';
import type { AccountId, OperationId, Uuid } from '@reps/shared/ids';
import type { Result } from '@reps/shared/result';
import { civilDateAt, deviceZone, mondayOf, type Instant } from '@reps/shared/time';
import {
  bodyData,
  type BodyData,
  type BodyProfileInput,
  type WizardGoal,
  type WizardTargets,
} from '../domains/body/index.ts';
import { foodMealSlots, foodPlanTemplates, type FoodMealSlots, type FoodPlanTemplates } from '../domains/food/index.ts';
import {
  backendEquipmentTags,
  backendRoutineServer,
  backendScheduleServer,
  STYLE_REST_SECONDS,
  type EquipmentTagServer,
  type RoutineServer,
  type ScheduleServer,
  type ScheduleWeekday,
  type StarterProgram,
} from '../domains/strength/index.ts';
import type { AppData } from './services.tsx';

/** The adapters only the wizard uses; absent in production (the backend ones), faked by tests. */
export type SetupClients = {
  body: Pick<BodyData, 'saveProfile'>;
  mealSlots: FoodMealSlots;
  planTemplates: FoodPlanTemplates;
  routines: Pick<RoutineServer, 'listRoutines' | 'saveRoutine'>;
  schedule: Pick<ScheduleServer, 'readWeekSchedule' | 'saveScheduleDay'>;
  places: Pick<EquipmentTagServer, 'locations' | 'createLocation' | 'setLocationEquipment'>;
};

export const backendSetupClients: SetupClients = {
  body: bodyData,
  mealSlots: foodMealSlots,
  planTemplates: foodPlanTemplates,
  routines: backendRoutineServer,
  schedule: backendScheduleServer,
  places: backendEquipmentTags,
};

export type PresetId = 'calories' | 'meals' | 'workouts' | 'water' | 'reminders' | 'dashboard';
export type FailedId = PresetId | 'profile';

/** Only what is ticked is present. */
export type SetupPlan = {
  profile: BodyProfileInput;
  calories?: { targets: WizardTargets; unit: 'kcal' | 'kJ' };
  meals?: { goal: WizardGoal; perDay: 3 | 4 | 5 };
  workouts?: {
    program: StarterProgram;
    style: keyof typeof STYLE_REST_SECONDS;
    /** The chosen weekdays, Monday = 1. */
    days: ScheduleWeekday[];
    placeName: string;
    equipment: string[];
  };
  water?: number;
  reminders?: true;
  dashboard?: 'daily' | 'training';
};

/** Energy in the chosen unit, whole (1 kcal = 4.184 kJ). */
export const energyIn = (kcal: Decimal, unit: 'kcal' | 'kJ'): Decimal =>
  unit === 'kcal' ? kcal : divideRounded(multiplyDecimals(kcal, '4.184' as Decimal), '1' as Decimal, 0);

const mealLabels = (perDay: 3 | 4 | 5): string[] => {
  const [breakfast, lunch, dinner] = [
    t('onboarding.meal.breakfast'),
    t('onboarding.meal.lunch'),
    t('onboarding.meal.dinner'),
  ];
  if (perDay === 3) return [breakfast, lunch, dinner];
  if (perDay === 4) return [breakfast, lunch, t('onboarding.meal.snack'), dinner];
  return [breakfast, t('onboarding.meal.snack1'), lunch, t('onboarding.meal.snack2'), dinner];
};

function value<T, E>(result: Result<T, E>): T {
  if (!result.ok) throw result.error;
  return result.value;
}

export async function applySetup(
  plan: SetupPlan,
  { accountId, data, now }: { accountId: AccountId; data: AppData; now: Instant },
): Promise<FailedId[]> {
  const clients = data.setup ?? backendSetupClients;
  const zone = data.zone ?? deviceZone();
  const today = civilDateAt(now, zone);
  const failed = new Set<FailedId>();

  const send = async <T, E extends { kind: string }>(
    key: readonly string[],
    payload: unknown,
    command: (opts: { operationId: OperationId; accountId: AccountId }) => Promise<Result<T, CommandError<E>>>,
  ): Promise<T> =>
    value(
      await runWithPending(pendingKey(accountId, 'setup', ...key), payload, (operationId) =>
        command({ operationId, accountId }),
      ),
    );
  const attempt = async (id: FailedId, work: () => Promise<void>): Promise<void> => {
    try {
      await work();
    } catch {
      failed.add(id);
    }
  };

  await attempt('profile', async () => {
    await send(['profile'], plan.profile, (o) => clients.body.saveProfile(plan.profile, o));
  });

  const { calories, meals, workouts, water, reminders, dashboard } = plan;
  if (calories)
    await attempt('calories', async () => {
      if (value(await data.food.getGoals()).length > 0) return;
      const { kcal, proteinG, fatG, carbsG } = calories.targets;
      const input = {
        energy: { value: energyIn(kcal, calories.unit), unit: calories.unit },
        proteinG,
        fatG,
        carbohydrateG: carbsG,
        effectiveFrom: today,
      };
      await send(['goal'], input, (o) => data.food.saveGoal(input, o));
    });

  if (water !== undefined)
    await attempt('water', async () => {
      const targets = value(await data.food.getNutrientTargets({ accountId }));
      if (targets.some((target) => target.nutrient === 'water')) return;
      const input = { nutrient: 'water', amount: String(water) as Decimal, unit: 'ml', effectiveFrom: today } as const;
      await send(['water'], input, (o) => data.food.saveNutrientTarget(input, o));
    });

  if (meals)
    await attempt('meals', async () => {
      const template = value(await clients.planTemplates.listPlanTemplates()).find(
        (found) => found.goal === meals.goal && found.meals === meals.perDay,
      );
      if (!template) throw new Error('no_template');
      // The plan's meals are slot positions, so the slots come first.
      const labels = mealLabels(meals.perDay);
      let slots = value(await clients.mealSlots.listMealSlots({ accountId }));
      const untouched = slots.length === 0;
      if (untouched) slots = (await send(['slots', 'seed'], {}, (o) => clients.mealSlots.saveMealSlots({}, o))).slots;
      if (untouched || slots.length < labels.length) {
        const input = {
          // A new account gets the chosen names; existing slots keep theirs and the missing ones are added.
          slots: untouched
            ? labels.map((label) => {
                const id = slots.find((slot) => slot.label === label)?.id;
                return id ? { id, label } : { label };
              })
            : [
                ...slots.map(({ id, label }) => ({ id, label })),
                ...labels.slice(slots.length).map((label) => ({ label })),
              ],
          baseRevision: Math.max(...slots.map((slot) => slot.revision)),
        };
        await send(['slots'], input, (o) => clients.mealSlots.saveMealSlots(input, o));
      }
      const input = { templateId: template.id, weekStart: mondayOf(today), entryZone: zone };
      const applied = await runWithPending(pendingKey(accountId, 'setup', 'plan'), input, (operationId) =>
        clients.planTemplates.applyPlanTemplate(input, { operationId, accountId }),
      );
      // A week that already has a plan keeps it (ADR-048).
      if (!applied.ok && applied.error.kind !== 'stale_revision') throw applied.error;
    });

  if (workouts) {
    const routineIds: Uuid[] = [];
    const rests = new Map<Uuid, number>();
    let fresh = false;
    await attempt('workouts', async () => {
      if (value(await clients.routines.listRoutines()).length > 0) return;
      fresh = true;
      const ids = new Map<string, Uuid>();
      for (const [index, session] of workouts.program.sessions.entries()) {
        const lines = [];
        for (const exercise of session.exercises) {
          let exerciseId = ids.get(exercise.name);
          if (!exerciseId) {
            const made = await send(['exercise', exercise.name], exercise.name, (o) =>
              data.strength.createExercise(exercise.name, o),
            );
            exerciseId = made.exercise.id;
            ids.set(exercise.name, exerciseId);
            rests.set(exerciseId, exercise.restSeconds);
          }
          lines.push({
            exerciseId,
            targetSets: exercise.sets,
            repsLow: exercise.min,
            repsHigh: exercise.max,
            restSeconds: exercise.restSeconds,
          });
        }
        const input = {
          routineId: null,
          baseRevision: null,
          routine: {
            name: t(`onboarding.routine.${session.template}`),
            weekday: workouts.days[index] ?? null,
            lines,
          },
        };
        const saved = await send(['routine', session.template], input, (o) => clients.routines.saveRoutine(input, o));
        routineIds.push(saved.id);
      }
    });
    if (fresh) {
      await attempt('workouts', async () => {
        const set = new Set(value(await data.strength.restTimers()).map((timer) => timer.exerciseId));
        for (const [exerciseId, durationSeconds] of rests) {
          if (set.has(exerciseId)) continue;
          const input = { exerciseId, baseRevision: 0, enabled: true, durationSeconds };
          await send(['timer', exerciseId], input, (o) => data.strength.setRestTimer(input, o));
        }
      });
      await attempt('workouts', async () => {
        const week = value(await clients.schedule.readWeekSchedule(mondayOf(today)));
        if (week.days.length > 0) return;
        for (const [index, plannedRoutineId] of routineIds.entries()) {
          const weekday = workouts.days[index];
          if (!weekday) continue;
          const input = { day: { weekday, dayType: 'hard' as const, plannedRoutineId }, baseRevision: 0 };
          await send(['day', String(weekday)], input, (o) => clients.schedule.saveScheduleDay(input, o));
        }
      });
    }
    await attempt('workouts', async () => {
      if (value(await clients.places.locations()).length > 0) return;
      const { location } = await send(['place'], workouts.placeName, (o) =>
        clients.places.createLocation(workouts.placeName, o),
      );
      if (workouts.equipment.length === 0) return;
      const input = { locationId: location.id, baseRevision: location.revision, tags: workouts.equipment };
      await send(['equipment'], input, (o) => clients.places.setLocationEquipment(input, o));
    });
  }

  if (reminders)
    await attempt('reminders', async () => {
      const stored = value(await data.identity.getNotificationPreferences());
      if (stored.some((preference) => preference.kind === 'meal_reminder')) return;
      const input = {
        draft: {
          kind: 'meal_reminder',
          localTime: '20:00',
          timeZone: zone,
          weekdays: [1, 2, 3, 4, 5, 6, 7],
          channel: 'in_app',
          enabled: true,
        },
        baseRevision: 0,
      } as const;
      await send(['reminder'], input, (o) => data.identity.saveNotificationPreference(input, o));
    });

  if (dashboard)
    await attempt('dashboard', async () => {
      if (value(await data.identity.getDashboardLayout({ surface: 'client_home' })) !== null) return;
      const [home, more] = await Promise.all([
        import('./dashboard/client-home.tsx'),
        import('./dashboard/client-home-more.tsx'),
      ]);
      const input = {
        surface: 'client_home',
        layout: editablePreset(dashboard, [...home.CLIENT_HOME_REGISTRY, ...more.MORE_REGISTRY]),
        baseRevision: null,
      } as const;
      await send(['layout'], input, (o) => data.identity.setDashboardLayout(input, o));
    });

  return [...failed];
}
