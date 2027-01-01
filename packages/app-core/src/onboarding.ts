// The setup wizard's form rules, for both apps: the steps' answers and their limits, what they propose, which presets are
// available and ticked, the comparison with what the account already has, and the plan a confirm writes. Platform-free; each app draws the steps with its own kit.
import {
  ACTIVITY_FACTORS,
  wizardProposal,
  wizardSafetyBlock,
  wizardWaterMl,
  type ActivityFactor,
  type BodySex,
  type WizardFocus,
  type WizardGoal,
  type WizardLevel,
  type WizardProfile,
} from '@reps/domain-body';
import {
  needsAgeNote,
  starterProgram,
  type ProgramPlace,
  type ProgramStyle,
  type ScheduleWeekday,
} from '@reps/domain-strength';
import { t, type MessageKey } from '@reps/i18n';
import { compareDecimals, parseDecimalRo, type Decimal } from '@reps/shared/decimal';
import {
  energyIn,
  mealLabels,
  slotsFit,
  type CompareId,
  type Existing,
  type PresetId,
  type SetupPlan,
} from './onboarding-presets.ts';

export { ACTIVITY_FACTORS };

export const TOTAL = 6;
export const PRESETS: readonly PresetId[] = [
  'calories',
  'meals',
  'workouts',
  'water',
  'reminders',
  'waterReminder',
  'workoutReminder',
  'dashboard',
];
/** Sanity limits against typing mistakes; `body_save_profile` refuses the same. */
const AGE = { min: 1, max: 120 };
const HEIGHT_CM = { min: '50' as Decimal, max: '250' as Decimal };
const WEIGHT_KG = { min: '20' as Decimal, max: '400' as Decimal };
export const ACTIVITY_KEYS: Readonly<Record<ActivityFactor, 'sedentary' | 'light' | 'moderate' | 'very' | 'extra'>> = {
  '1.2': 'sedentary',
  '1.375': 'light',
  '1.55': 'moderate',
  '1.725': 'very',
  '1.9': 'extra',
};
export const SCREENING = ['pregnancy', 'eating', 'condition', 'symptoms', 'advice'] as const;
export const EQUIPMENT = ['bar', 'dumbbells', 'machines', 'bands', 'bodyweight'] as const;
export const WEEKDAYS: readonly ScheduleWeekday[] = [1, 2, 3, 4, 5, 6, 7];
export const TITLES: Readonly<Record<number, MessageKey>> = {
  0: 'onboarding.welcome.title',
  1: 'onboarding.about.title',
  2: 'onboarding.goal.title',
  3: 'onboarding.training.title',
  4: 'onboarding.preferences.title',
  5: 'onboarding.presets.title',
};

export type Answers = {
  screening: 'yes' | 'no' | null;
  sex: BodySex | null;
  age: string;
  height: string;
  weight: string;
  activity: ActivityFactor | null;
  goal: WizardGoal | null;
  focus: WizardFocus | null;
  level: WizardLevel | null;
  style: ProgramStyle | null;
  days: ScheduleWeekday[];
  place: ProgramPlace | null;
  equipment: (typeof EQUIPMENT)[number][];
  energyUnit: 'kcal' | 'kJ';
  massUnit: 'kg' | 'lb' | null;
  cycle: boolean;
  meals: '3' | '4' | '5';
};

export const EMPTY: Answers = {
  screening: null,
  sex: null,
  age: '',
  height: '',
  weight: '',
  activity: null,
  goal: null,
  focus: null,
  level: null,
  style: null,
  days: [],
  place: null,
  equipment: [],
  energyUnit: 'kcal',
  massUnit: null,
  cycle: false,
  meals: '4',
};

const ageOf = (raw: string): number | null => {
  const age = /^[0-9]{1,3}$/.test(raw.trim()) ? Number(raw.trim()) : null;
  return age !== null && age >= AGE.min && age <= AGE.max ? age : null;
};
const measureOf = (raw: string, { min, max }: { min: Decimal; max: Decimal }): Decimal | null => {
  const parsed = parseDecimalRo(raw);
  return parsed.ok && compareDecimals(parsed.value, min) >= 0 && compareDecimals(parsed.value, max) <= 0
    ? parsed.value
    : null;
};
/** An empty field is a skipped answer; anything else must read. */
export const aboutProblems = ({ age, height, weight }: Answers) => ({
  age: age.trim() !== '' && ageOf(age) === null,
  height: height.trim() !== '' && measureOf(height, HEIGHT_CM) === null,
  weight: weight.trim() !== '' && measureOf(weight, WEIGHT_KG) === null,
});

export const toggled = <T>(list: readonly T[], item: T): T[] =>
  list.includes(item) ? list.filter((other) => other !== item) : [...list, item];

/** Everything the answers decide. */
export function deriveWizard(answers: Answers, unticked: readonly PresetId[]) {
  const profile: WizardProfile = {
    sex: answers.sex,
    ageYears: ageOf(answers.age),
    heightCm: measureOf(answers.height, HEIGHT_CM),
    weightKg: measureOf(answers.weight, WEIGHT_KG),
    activityFactor: answers.activity,
    healthFlag: answers.screening === null ? null : answers.screening === 'yes',
    goal: answers.goal,
    focus: answers.focus,
    level: answers.level,
  };
  const { ageYears } = profile;
  const underAge = ageYears !== null && ageYears < 18;
  const offerCycle = answers.sex === 'female' && !underAge;
  const safety = wizardSafetyBlock(profile);
  const proposal = wizardProposal(profile);
  const level = answers.level ?? 'beginner';
  const style = answers.style ?? 'general';
  const program = starterProgram({
    level,
    style,
    place: answers.place ?? 'gym',
    days: answers.days.length || 3,
    healthFlag: profile.healthFlag,
    ageYears,
  });
  const water = wizardWaterMl(profile);
  const available: Record<PresetId, boolean> = {
    calories: proposal.kind === 'targets',
    meals: proposal.kind === 'targets',
    workouts: program !== null,
    water: water !== null,
    // Under 18 gets no preset at all (owner decision 2027-01-01).
    reminders: !underAge,
    waterReminder: !underAge,
    workoutReminder: !underAge && answers.days.length > 0,
    dashboard: !underAge,
  };
  const ticked = (id: PresetId) => available[id] && !unticked.includes(id);

  return {
    profile,
    ageYears,
    underAge,
    offerCycle,
    safety,
    proposal,
    program,
    style,
    level,
    water,
    available,
    ticked,
  };
}

export type Wizard = ReturnType<typeof deriveWizard>;

/** The line under one preset: what it would write, or why it is not offered. */
export function presetHint(id: PresetId, answers: Answers, wizard: Wizard): string | undefined {
  const { available, underAge, safety, proposal, ageYears, style, level } = wizard;
  if (!available[id]) {
    if (id === 'workoutReminder' && !underAge) return t('onboarding.preset.workoutReminder.needDays');
    if (safety !== null || underAge || id === 'reminders' || id === 'dashboard') return t('onboarding.unavailable');
    return t(id === 'calories' || id === 'meals' ? 'onboarding.needData' : 'onboarding.needAge');
  }
  if (id === 'calories')
    return proposal.kind === 'targets'
      ? t('onboarding.preset.calories.proposal', {
          energy: energyIn(proposal.kcal, answers.energyUnit),
          unit: t(answers.energyUnit === 'kJ' ? 'onboarding.energyUnit.kj' : 'onboarding.energyUnit.kcal'),
          protein: proposal.proteinG,
          fat: proposal.fatG,
          carbs: proposal.carbsG,
        })
      : undefined;
  if (id === 'workouts' && ageYears !== null && needsAgeNote(ageYears, style, level))
    return t('onboarding.preset.workouts.ageNote');
  return t(`onboarding.preset.${id}.hint`);
}

export const COMPARED: readonly CompareId[] = ['calories', 'meals', 'workouts', 'water'];
const isCompared = (id: PresetId): id is CompareId => (COMPARED as readonly PresetId[]).includes(id);
export type Choice = 'keep' | 'suggested';
export type Picks = Partial<Record<CompareId, Choice>>;
export type Comparison = {
  existing: string[];
  suggested: string[];
  /** Why there is no pick, or what a replacement does. */
  notes: string[];
  canPick: boolean;
};

const dayName = (day: number) => t(`onboarding.day.${day as ScheduleWeekday}`);

/** Existing next to suggested; null when the account has nothing of this item, or nothing is suggested. */
export function compareItem(
  id: PresetId,
  answers: Answers,
  wizard: Wizard,
  existing: Existing | null,
): Comparison | null {
  const { available, proposal, program, water } = wizard;
  if (!existing || !isCompared(id) || !available[id]) return null;

  if (id === 'calories') {
    if (proposal.kind !== 'targets' || existing.goals.length === 0) return null;
    const trainers = existing.goals.find((goal) => goal.setBy !== goal.clientId);
    const goal = trainers ?? existing.goals[0];
    if (!goal) return null;
    const lines = (energy: string, unit: string, protein: string | null, fat: string | null, carbs: string | null) => [
      t('onboarding.compare.energy', {
        energy,
        unit: t(unit === 'kJ' ? 'onboarding.energyUnit.kj' : 'onboarding.energyUnit.kcal'),
      }),
      ...(protein === null ? [] : [t('onboarding.compare.protein', { value: protein })]),
      ...(fat === null ? [] : [t('onboarding.compare.fat', { value: fat })]),
      ...(carbs === null ? [] : [t('onboarding.compare.carbs', { value: carbs })]),
    ];
    return {
      existing: lines(goal.energy.value, goal.energy.unit, goal.proteinG, goal.fatG, goal.carbohydrateG),
      suggested: lines(
        energyIn(proposal.kcal, answers.energyUnit),
        answers.energyUnit,
        proposal.proteinG,
        proposal.fatG,
        proposal.carbsG,
      ),
      notes: trainers ? [t('onboarding.compare.trainerGoal')] : [],
      canPick: !trainers,
    };
  }

  if (id === 'water') {
    if (water === null || existing.water.length === 0) return null;
    const seen = new Set<number | null>();
    const lines: string[] = [];
    // The first row of a weekday is the one in force.
    for (const target of existing.water) {
      if (seen.has(target.weekday)) continue;
      seen.add(target.weekday);
      const amount = t('onboarding.compare.water', { amount: target.amount });
      lines.push(target.weekday === null ? amount : `${dayName(target.weekday)}: ${amount}`);
    }
    return {
      existing: lines,
      suggested: [t('onboarding.compare.water', { amount: String(water) })],
      notes: [],
      canPick: true,
    };
  }

  if (id === 'meals') {
    const { plan, slots } = existing;
    if (proposal.kind !== 'targets' || !plan) return null;
    const labels = mealLabels(Number(answers.meals) as 3 | 4 | 5);
    const fits = slots.length === 0 || slotsFit(slots, labels);
    const trainers = plan.source === 'trainer';
    return {
      existing: [
        t('onboarding.compare.plan', { items: String(plan.items), days: String(plan.days) }),
        ...(plan.kcalPerDay === null
          ? []
          : [
              t('onboarding.compare.energy', {
                energy: String(plan.kcalPerDay),
                unit: t('onboarding.energyUnit.kcal'),
              }),
            ]),
        ...plan.meals,
      ],
      suggested: [
        t('onboarding.compare.energy', { energy: proposal.kcal, unit: t('onboarding.energyUnit.kcal') }),
        ...labels,
      ],
      notes: trainers
        ? [t('onboarding.compare.trainerPlan')]
        : fits
          ? []
          : [t('onboarding.compare.slots', { mine: slots.map((slot) => slot.label).join(', ') })],
      canPick: fits && !trainers,
    };
  }

  const { routines, days, accountId } = existing;
  if (!program || (routines.length === 0 && days.length === 0)) return null;
  const chosen = [...answers.days].sort();
  const fromTrainer = routines.some((routine) => routine.authorId !== accountId);
  return {
    existing: [
      ...routines.map((routine) => {
        const planned = days.filter((day) => day.plannedRoutineId === routine.id).map((day) => day.weekday);
        const on = [...new Set([...(routine.weekday === null ? [] : [routine.weekday]), ...planned])].sort();
        return `${routine.name}: ${on.length ? on.map(dayName).join(', ') : t('onboarding.compare.noDay')}`;
      }),
      ...days
        .filter((day) => !routines.some((routine) => routine.id === day.plannedRoutineId))
        .map((day) => `${dayName(day.weekday)}: ${t(`onboarding.compare.dayType.${day.dayType}`)}`),
    ],
    suggested: program.sessions.map((session, index) => {
      const day = chosen[index];
      return `${t(`onboarding.routine.${session.template}`)}: ${day ? dayName(day) : t('onboarding.compare.noDay')}`;
    }),
    notes:
      chosen.length === 0
        ? [t('onboarding.preset.workoutReminder.needDays')]
        : [t('onboarding.compare.workouts'), ...(fromTrainer ? [t('onboarding.compare.trainerRoutines')] : [])],
    canPick: chosen.length > 0,
  };
}

/**
 * What a confirm writes: only what is ticked or chosen. An item the account already has is written only when the
 * athlete picked the suggestion.
 */
export function setupPlan(
  answers: Answers,
  wizard: Wizard,
  existing: Existing | null = null,
  picks: Picks = {},
): SetupPlan {
  const { profile, ageYears, offerCycle, proposal, program, style, water, ticked } = wizard;
  const replace: CompareId[] = [];
  const wanted = (id: CompareId): boolean => {
    const comparison = compareItem(id, answers, wizard, existing);
    if (!comparison) return ticked(id);
    if (!comparison.canPick || picks[id] !== 'suggested') return false;
    replace.push(id);
    return true;
  };
  const plan: SetupPlan = {
    profile: {
      sex: profile.sex,
      ageYears,
      heightCm: profile.heightCm,
      weightKg: profile.weightKg,
      activityFactor: profile.activityFactor,
      healthFlag: profile.healthFlag !== false,
    },
  };
  if (proposal.kind === 'targets') {
    if (wanted('calories')) plan.calories = { targets: proposal, unit: answers.energyUnit };
    // A goal that gets no deficit takes the maintenance plan.
    const noDeficit = proposal.notices.some((notice) => notice.startsWith('no_deficit'));
    if (wanted('meals'))
      plan.meals = {
        goal: noDeficit ? 'maintain' : (answers.goal ?? 'maintain'),
        perDay: Number(answers.meals) as 3 | 4 | 5,
        targetKcal: proposal.kcal,
        ...(replace.includes('meals') && existing?.plan ? { replaceRevision: existing.plan.revision } : {}),
      };
  }
  if (program && wanted('workouts')) plan.workouts = { program, style, days: [...answers.days].sort() };
  // Places and equipment are answers of their own, not part of the starter workouts.
  if (answers.place !== null || answers.equipment.length > 0)
    plan.places = {
      name: t(`onboarding.place.${answers.place ?? 'gym'}`),
      equipment: answers.equipment.map((item) => t(`onboarding.equipment.${item}`)),
    };
  if (water !== null && wanted('water')) plan.water = water;
  const everyDay: ScheduleWeekday[] = [...WEEKDAYS];
  plan.reminders = [
    { preset: 'reminders' as const, kind: 'meal_reminder' as const, localTime: '20:00', weekdays: everyDay },
    { preset: 'waterReminder' as const, kind: 'water_reminder' as const, localTime: '12:00', weekdays: everyDay },
    {
      preset: 'workoutReminder' as const,
      kind: 'workout_reminder' as const,
      localTime: '18:00',
      weekdays: [...answers.days].sort(),
    },
  ].filter(({ preset }) => ticked(preset));
  if (ticked('dashboard')) plan.dashboard = answers.focus === 'training' ? 'training' : 'daily';
  if (answers.massUnit) plan.massUnit = answers.massUnit;
  if (offerCycle && answers.cycle) plan.cycle = true;
  if (replace.length > 0) plan.replace = replace;
  return plan;
}
