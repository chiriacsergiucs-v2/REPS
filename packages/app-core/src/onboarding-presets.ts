// What the setup wizard writes on confirm, for both apps: the body profile, the chosen preferences and the ticked presets.
// Nothing that already exists is overwritten unless the plan names it in `replace` (the athlete's pick in the comparison;
// never a trainer's goal, plan or routine); what is kept without a pick is answered as skipped. Each part runs on
// its own, and one that fails is named, so that it can be run again. A separate export, loaded with the wizard only, so
// the adapters stay out of the web start chunk (D-481). The pending-command runner and the dashboard registry are the
// app's own, so both are passed in (ADR-041: backend types only here).
import type { CommandError, pendingKey, runWithPending } from '@reps/backend';
import {
  bodyProfileData,
  type BodyProfileData,
  type BodyProfileInput,
  type WizardGoal,
  type WizardTargets,
} from '@reps/domain-body';
import {
  foodMealSlots,
  foodPlans,
  foodPlanTemplates,
  type FoodData,
  type FoodGoal,
  type MealSlot,
  type NutrientTarget,
  type FoodMealSlots,
  type FoodPlans,
  type FoodPlanTemplates,
} from '@reps/domain-food';
import type { HealthData } from '@reps/domain-health';
import type { IdentityData, ReminderKind, Weekday } from '@reps/domain-identity';
import {
  backendEquipmentTags,
  backendRoutineServer,
  backendScheduleServer,
  searchExerciseCatalog,
  strengthData,
  STYLE_REST_SECONDS,
  type EquipmentTagServer,
  type Routine,
  type RoutineLine,
  type ScheduleDay,
  type RoutineServer,
  type ScheduleServer,
  type ScheduleWeekday,
  type StarterProgram,
  type StrengthData,
} from '@reps/domain-strength';
import { t } from '@reps/i18n';
import type { WidgetRegistry } from '@reps/shared/dashboard';
import { editablePreset } from '@reps/shared/dashboard-presets';
import { divideRounded, multiplyDecimals, type Decimal } from '@reps/shared/decimal';
import type { AccountId, OperationId, Uuid } from '@reps/shared/ids';
import type { Result } from '@reps/shared/result';
import { civilDateAt, deviceZone, mondayOf, type IanaZone, type Instant } from '@reps/shared/time';

/** The adapters only the wizard uses; absent in production (the backend ones), faked by tests. */
export type SetupClients = {
  body: Pick<BodyProfileData, 'getProfile' | 'saveProfile'>;
  mealSlots: FoodMealSlots;
  planTemplates: FoodPlanTemplates;
  routines: Pick<RoutineServer, 'listRoutines' | 'saveRoutine'>;
  schedule: Pick<ScheduleServer, 'readWeekSchedule' | 'saveScheduleDay'>;
  places: Pick<EquipmentTagServer, 'locations' | 'createLocation' | 'setLocationEquipment'>;
  plans: Pick<FoodPlans, 'listPlans' | 'listItemEnergy'>;
  catalog: typeof searchExerciseCatalog;
  equipment: Pick<StrengthData, 'equipment' | 'saveEquipment'>;
  cycle?: Pick<HealthData, 'giveConsent'>;
};

export const backendSetupClients: SetupClients = {
  body: bodyProfileData,
  mealSlots: foodMealSlots,
  planTemplates: foodPlanTemplates,
  routines: backendRoutineServer,
  schedule: backendScheduleServer,
  places: backendEquipmentTags,
  plans: foodPlans,
  catalog: searchExerciseCatalog,
  equipment: strengthData,
};

export type PresetId =
  'calories' | 'meals' | 'workouts' | 'water' | 'reminders' | 'waterReminder' | 'workoutReminder' | 'dashboard';
export type FailedId = PresetId | 'profile' | 'units' | 'places' | 'cycle';
/** The items the wizard compares with what the account already has. */
export type CompareId = 'calories' | 'water' | 'meals' | 'workouts';
export type SetupOutcome = { failed: FailedId[]; skipped: FailedId[] };

export type ReminderPlan = {
  preset: 'reminders' | 'waterReminder' | 'workoutReminder';
  kind: ReminderKind;
  localTime: string;
  weekdays: Weekday[];
};

/** Only what is ticked or chosen is present. */
export type SetupPlan = {
  profile: BodyProfileInput;
  calories?: { targets: WizardTargets; unit: 'kcal' | 'kJ' };
  /** `replaceRevision`: the current week's plan the athlete chose to replace, at the revision compared. */
  meals?: { goal: WizardGoal; perDay: 3 | 4 | 5; targetKcal: Decimal; replaceRevision?: number };
  workouts?: {
    program: StarterProgram;
    style: keyof typeof STYLE_REST_SECONDS;
    /** The chosen weekdays, Monday = 1. */
    days: ScheduleWeekday[];
  };
  places?: { name: string; equipment: string[] };
  /** The weight unit the athlete chose. */
  massUnit?: 'kg' | 'lb';
  /** The cycle consent, given on its own text (ADR-058). */
  cycle?: true;
  water?: number;
  reminders?: ReminderPlan[];
  dashboard?: 'daily' | 'training';
  /** Existing items the athlete chose to replace with the suggestion. */
  replace?: CompareId[];
};

/** Energy in the chosen unit, whole (1 kcal = 4.184 kJ). */
export const energyIn = (kcal: Decimal, unit: 'kcal' | 'kJ'): Decimal =>
  unit === 'kcal' ? kcal : divideRounded(multiplyDecimals(kcal, '4.184' as Decimal), '1' as Decimal, 0);

export const mealLabels = (perDay: 3 | 4 | 5): string[] => {
  const [breakfast, lunch, dinner] = [
    t('onboarding.meal.breakfast'),
    t('onboarding.meal.lunch'),
    t('onboarding.meal.dinner'),
  ];
  if (perDay === 3) return [breakfast, lunch, dinner];
  if (perDay === 4) return [breakfast, lunch, t('onboarding.meal.snack'), dinner];
  return [breakfast, t('onboarding.meal.snack1'), lunch, t('onboarding.meal.snack2'), dinner];
};

/** A plan goes into the account's slots only when they are the same meals: slots hold the journal, never renamed. */
export const slotsFit = (slots: readonly Pick<MealSlot, 'label'>[], labels: readonly string[]): boolean =>
  slots.length === labels.length && slots.every((slot, index) => slot.label === labels[index]);

function value<T, E>(result: Result<T, E>): T {
  if (!result.ok) throw result.error;
  return result.value;
}

/** The app's own data adapters the wizard writes through, its connected backend ones and, in tests, fakes. */
export type SetupData = {
  food: Pick<FoodData, 'getGoals' | 'saveGoal' | 'getNutrientTargets' | 'saveNutrientTarget'>;
  identity: Pick<
    IdentityData,
    'getNotificationPreferences' | 'saveNotificationPreference' | 'getDashboardLayout' | 'setDashboardLayout'
  >;
  strength: Pick<StrengthData, 'createExercise' | 'restTimers' | 'setRestTimer'>;
  setup?: SetupClients;
  zone?: IanaZone;
};

export type SetupContext = {
  accountId: AccountId;
  data: SetupData;
  now: Instant;
  /** The app's retry-safe command runner (one operation id per intent, ADR-010). */
  runner: { pendingKey: typeof pendingKey; runWithPending: typeof runWithPending };
  /** The cycle consent command; absent in a build without F-140. */
  cycle?: Pick<HealthData, 'giveConsent'> | undefined;
  /** The client-home widget types of this build, read only when the dashboard preset runs. */
  homeRegistry(): Promise<WidgetRegistry>;
};

/** What the account already has of the four compared items. */
export type Existing = {
  accountId: AccountId;
  /** The goals the account sees, its own and a trainer's, newest start first. */
  goals: FoodGoal[];
  /** The water targets, the one in force first for each weekday. */
  water: NutrientTarget[];
  /** The current week's meal plan. */
  plan: {
    revision: number;
    source: string;
    items: number;
    days: number;
    meals: string[];
    /** Null when a planned item has no energy value. */
    kcalPerDay: number | null;
  } | null;
  slots: MealSlot[];
  routines: Routine[];
  days: ScheduleDay[];
};

export async function readExisting({
  accountId,
  data,
  now,
}: Pick<SetupContext, 'accountId' | 'data' | 'now'>): Promise<Existing> {
  const clients = data.setup ?? backendSetupClients;
  const weekStart = mondayOf(civilDateAt(now, data.zone ?? deviceZone()));
  const [goals, targets, plans, slots, routines, week] = await Promise.all([
    data.food.getGoals(),
    data.food.getNutrientTargets({ accountId }),
    clients.plans.listPlans({ accountId, weekStart }),
    clients.mealSlots.listMealSlots({ accountId }),
    clients.routines.listRoutines(),
    clients.schedule.readWeekSchedule(weekStart),
  ]);
  const mealSlots = value(slots);
  const found = value(plans)[0];
  let plan: Existing['plan'] = null;
  if (found) {
    const energy = value(await clients.plans.listItemEnergy({ accountId, planId: found.id }));
    const days = new Set(found.items.map((item) => item.weekday)).size;
    const known = energy.length > 0 && energy.every((item) => item.energyValue !== null);
    const total = energy.reduce(
      (sum, item) => sum + Number(item.energyValue) / (item.energyUnit === 'kJ' ? 4.184 : 1),
      0,
    );
    const used = new Set(found.items.map((item) => item.mealSlotId));
    plan = {
      revision: found.revision,
      source: found.source,
      items: found.items.length,
      days,
      meals: mealSlots.filter((slot) => used.has(slot.id)).map((slot) => slot.label),
      kcalPerDay: known && days > 0 ? Math.round(total / days) : null,
    };
  }
  return {
    accountId,
    goals: value(goals),
    water: value(targets).filter((target) => target.nutrient === 'water'),
    plan,
    slots: mealSlots,
    routines: value(routines),
    days: value(week).days,
  };
}

/** A routine with exactly this session's lines, so that a retry does not save it twice. */
const sameLines = (lines: readonly RoutineLine[], session: StarterProgram['sessions'][number]): boolean =>
  lines.length === session.exercises.length &&
  session.exercises.every((exercise, index) => {
    const line = lines[index];
    return (
      line?.exerciseName === exercise.name &&
      line.targetSets === exercise.sets &&
      line.repsLow === exercise.min &&
      line.repsHigh === exercise.max &&
      line.restSeconds === exercise.restSeconds &&
      (line.hold ?? false) === (exercise.hold ?? false)
    );
  });

/** `only` limits a retry to the parts that failed. */
export async function applySetup(
  plan: SetupPlan,
  { accountId, data, now, runner: { pendingKey, runWithPending }, cycle: cycleClient, homeRegistry }: SetupContext,
  only?: readonly FailedId[],
): Promise<SetupOutcome> {
  const clients = data.setup ?? backendSetupClients;
  const zone = data.zone ?? deviceZone();
  const today = civilDateAt(now, zone);
  const failed = new Set<FailedId>();
  const skipped = new Set<FailedId>();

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
    if (only && !only.includes(id)) return;
    try {
      await work();
    } catch {
      failed.add(id);
    }
  };

  await attempt('profile', async () => {
    const next = plan.profile;
    let profile = next;
    // A value left blank keeps the stored one; the screening answer is always the new one.
    if (Object.values(next).includes(null)) {
      const stored = value(await clients.body.getProfile({ accountId }));
      if (stored)
        profile = {
          sex: next.sex ?? stored.sex,
          ageYears: next.ageYears ?? stored.ageYears,
          heightCm: next.heightCm ?? stored.heightCm,
          weightKg: next.weightKg ?? stored.weightKg,
          activityFactor: next.activityFactor ?? stored.activityFactor,
          healthFlag: next.healthFlag,
        };
    }
    await send(['profile'], profile, (o) => clients.body.saveProfile(profile, o));
  });

  const { calories, meals, workouts, places, water, reminders, dashboard, massUnit, cycle } = plan;
  const replacing = (id: CompareId) => plan.replace?.includes(id) ?? false;
  if (cycle)
    await attempt('cycle', async () => {
      const consent = clients.cycle ?? cycleClient;
      if (!consent) throw new Error('no_cycle');
      await send(['cycle'], {}, (o) => consent.giveConsent(o));
    });

  if (massUnit)
    await attempt('units', async () => {
      const stored = value(await clients.equipment.equipment());
      if (stored) {
        if (stored.unit !== massUnit) skipped.add('units');
        return;
      }
      // The unit alone: no bar mass and no plates are assumed (D-331).
      const equipment = { unit: massUnit, barMass: null, collarsCounted: false, collarMass: null, platePairs: [] };
      const input = { baseRevision: 0, equipment };
      await send(['units'], input, (o) => clients.equipment.saveEquipment(input, o));
    });

  if (calories)
    await attempt('calories', async () => {
      const goals = value(await data.food.getGoals());
      // A trainer's goal is never replaced; the athlete's own only when picked.
      if (goals.some((goal) => goal.setBy !== goal.clientId) || (goals.length > 0 && !replacing('calories')))
        return void skipped.add('calories');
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
      const stored = targets.filter((target) => target.nutrient === 'water');
      if (stored.length > 0 && !replacing('water')) return void skipped.add('water');
      // A weekday's own target wins over the daily one, so a replaced weekday gets the new amount too.
      for (const weekday of new Set([null, ...stored.map((target) => target.weekday)])) {
        const input = {
          nutrient: 'water',
          amount: String(water) as Decimal,
          unit: 'ml',
          effectiveFrom: today,
          ...(weekday === null ? {} : { weekday }),
        } as const;
        await send(['water', ...(weekday === null ? [] : [String(weekday)])], input, (o) =>
          data.food.saveNutrientTarget(input, o),
        );
      }
    });

  if (meals)
    await attempt('meals', async () => {
      // A week that already has a plan keeps it (ADR-048) unless the athlete picked the replacement.
      const weekStart = mondayOf(today);
      const replace = replacing('meals');
      if (!replace && value(await clients.plans.listPlans({ accountId, weekStart })).length > 0)
        return void skipped.add('meals');
      const template = value(await clients.planTemplates.listPlanTemplates()).find(
        (found) => found.goal === meals.goal && found.meals === meals.perDay,
      );
      if (!template) throw new Error('no_template');
      // The plan's meals are slot positions, so the slots come first.
      const labels = mealLabels(meals.perDay);
      let slots = value(await clients.mealSlots.listMealSlots({ accountId }));
      // The command seeds its own names on first use. A retry may find that seed left by this run's failed rename.
      const untouched =
        slots.length === 0 || (!replace && only !== undefined && slots.every((slot) => slot.revision === 1));
      // Slots the account already has are never changed: a plan goes into them only when they are the same meals.
      const same = slotsFit(slots, labels);
      if (!untouched && !same) return void skipped.add('meals');
      if (slots.length === 0)
        slots = (await send(['slots', 'seed'], {}, (o) => clients.mealSlots.saveMealSlots({}, o))).slots;
      if (untouched && !same) {
        const input = {
          slots: labels.map((label) => {
            const id = slots.find((slot) => slot.label === label)?.id;
            return id ? { id, label } : { label };
          }),
          baseRevision: Math.max(...slots.map((slot) => slot.revision)),
        };
        await send(['slots'], input, (o) => clients.mealSlots.saveMealSlots(input, o));
      }
      const { targetKcal, replaceRevision } = meals;
      const input = {
        templateId: template.id,
        weekStart,
        entryZone: zone,
        targetKcal,
        ...(replaceRevision === undefined ? {} : { replaceRevision }),
      };
      const applied = await runWithPending(pendingKey(accountId, 'setup', 'plan'), input, (operationId) =>
        clients.planTemplates.applyPlanTemplate(input, { operationId, accountId }),
      );
      if (applied.ok) return;
      if (applied.error.kind !== 'stale_revision') throw applied.error;
      skipped.add('meals');
    });

  if (workouts)
    await attempt('workouts', async () => {
      const names = workouts.program.sessions.map((session) => t(`onboarding.routine.${session.template}`));
      const existing = value(await clients.routines.listRoutines());
      const replace = replacing('workouts');
      // Routines that are not this program's are the account's own. Some of its own are an earlier, unfinished run.
      if (!replace && existing.some((routine) => !names.includes(routine.name))) return void skipped.add('workouts');

      const reschedule = async (routine: Routine, weekday: ScheduleWeekday | null) => {
        const lines = routine.lines.map(({ exerciseId, targetSets, repsLow, repsHigh, restSeconds, hold }) => ({
          exerciseId,
          targetSets,
          repsLow,
          repsHigh,
          restSeconds,
          ...(hold ? { hold } : {}),
        }));
        const input = {
          routineId: routine.id,
          baseRevision: routine.revision,
          routine: { name: routine.name, weekday, lines },
        };
        await send(['weekday', routine.id], input, (o) => clients.routines.saveRoutine(input, o));
      };

      const ids = new Map<string, Uuid>();
      const rests = new Map<Uuid, number>();
      const routineIds: Uuid[] = [];
      for (const [index, session] of workouts.program.sessions.entries()) {
        const name = t(`onboarding.routine.${session.template}`);
        const weekday = workouts.days[index] ?? null;
        // Replacing reuses only the account's own routine with these very lines; any other is left as it is.
        const found = existing.find(
          (routine) =>
            routine.name === name &&
            (!replace || (routine.authorId === accountId && sameLines(routine.lines, session))),
        );
        if (found) {
          routineIds.push(found.id);
          for (const line of found.lines) if (line.restSeconds !== null) rests.set(line.exerciseId, line.restSeconds);
          if (replace && found.weekday !== weekday) await reschedule(found, weekday);
          continue;
        }
        const lines = [];
        for (const exercise of session.exercises) {
          let exerciseId = ids.get(exercise.name);
          if (!exerciseId) {
            const search = await clients.catalog(exercise.name);
            const catalogId = search.ok ? search.value.find((row) => row.name === exercise.name)?.id : undefined;
            const made = await send(['exercise', exercise.name], [exercise.name, catalogId ?? null], (o) =>
              data.strength.createExercise(exercise.name, o, catalogId),
            );
            exerciseId = made.exercise.id;
            ids.set(exercise.name, exerciseId);
          }
          rests.set(exerciseId, exercise.restSeconds);
          lines.push({
            exerciseId,
            targetSets: exercise.sets,
            repsLow: exercise.min,
            repsHigh: exercise.max,
            restSeconds: exercise.restSeconds,
            ...(exercise.hold ? { hold: true } : {}),
          });
        }
        const input = {
          routineId: null,
          baseRevision: null,
          routine: { name, weekday, lines },
        };
        const saved = await send(['routine', session.template], input, (o) => clients.routines.saveRoutine(input, o));
        routineIds.push(saved.id);
      }

      // The other routines stay in the list without a weekday. A trainer's are not touched (a save would copy it).
      if (replace)
        for (const routine of existing)
          if (routine.authorId === accountId && routine.weekday !== null && !routineIds.includes(routine.id))
            await reschedule(routine, null);

      const timed = new Set(value(await data.strength.restTimers()).map((timer) => timer.exerciseId));
      for (const [exerciseId, durationSeconds] of rests) {
        if (timed.has(exerciseId)) continue;
        const input = { exerciseId, baseRevision: 0, enabled: true, durationSeconds };
        await send(['timer', exerciseId], input, (o) => data.strength.setRestTimer(input, o));
      }

      const week = value(await clients.schedule.readWeekSchedule(mondayOf(today)));
      // A week the account already scheduled is its own; a retry only completes the days this run began.
      if (!replace && week.days.length > 0 && only === undefined) return void skipped.add('workouts');
      const saveDay = async (day: Omit<ScheduleDay, 'revision'>, baseRevision: number) => {
        const input = { day, baseRevision };
        await send(['day', String(day.weekday)], input, (o) => clients.schedule.saveScheduleDay(input, o));
      };
      for (const [index, plannedRoutineId] of routineIds.entries()) {
        const weekday = workouts.days[index];
        if (!weekday) continue;
        const stored = week.days.find((day) => day.weekday === weekday);
        if (stored && (!replace || (stored.plannedRoutineId === plannedRoutineId && stored.dayType === 'hard')))
          continue;
        await saveDay({ weekday, dayType: 'hard', plannedRoutineId }, stored?.revision ?? 0);
      }
      if (replace)
        for (const day of week.days)
          if (day.plannedRoutineId !== null && !workouts.days.includes(day.weekday))
            await saveDay({ weekday: day.weekday, dayType: 'rest', plannedRoutineId: null }, day.revision);
    });

  if (places)
    await attempt('places', async () => {
      const stored = value(await clients.places.locations());
      const mine = stored.find((location) => location.name === places.name);
      // Other places, or this one with its equipment already set, are the account's own.
      if (stored.length > 0 && (!mine || mine.equipmentTags.length > 0)) return void skipped.add('places');
      const { location } = await send(['place'], places.name, (o) => clients.places.createLocation(places.name, o));
      if (places.equipment.length === 0) return;
      const input = { locationId: location.id, baseRevision: location.revision, tags: places.equipment };
      await send(['equipment'], input, (o) => clients.places.setLocationEquipment(input, o));
    });

  for (const { preset, kind, localTime, weekdays } of reminders ?? [])
    await attempt(preset, async () => {
      const stored = value(await data.identity.getNotificationPreferences());
      if (stored.some((preference) => preference.kind === kind)) return void skipped.add(preset);
      const input = {
        draft: { kind, localTime, timeZone: zone, weekdays, channel: 'in_app' as const, enabled: true },
        baseRevision: 0,
      };
      await send(['reminder', kind], input, (o) => data.identity.saveNotificationPreference(input, o));
    });

  if (dashboard)
    await attempt('dashboard', async () => {
      if (value(await data.identity.getDashboardLayout({ surface: 'client_home' })) !== null)
        return void skipped.add('dashboard');
      const input = {
        surface: 'client_home',
        layout: editablePreset(dashboard, await homeRegistry()),
        baseRevision: null,
      } as const;
      await send(['layout'], input, (o) => data.identity.setDashboardLayout(input, o));
    });

  return { failed: [...failed], skipped: [...skipped] };
}
