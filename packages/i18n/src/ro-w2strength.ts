// Romanian text of the schedule override removal (Task 158, SCR-081) and of the finish confirmation state (Task 247,
// SCR-020, SCR-021). All wording is PROPOSED, for the copy review. Kept out of the merged `ro` table and loaded with the
// strength route chunk. Two tables, so the finish texts leave a build without F-059 with their code (T-201).
import { fill, plural, type Params } from './index.ts';

export const roScheduleRemove = {
  'schedule.override.remove': 'Elimină: {action}, {day}',
  'schedule.override.removeConfirm': 'Elimini schimbarea „{action}” din {day}?',
  'schedule.override.removeYes': 'Elimină',
  'schedule.override.removed': 'Schimbarea a fost eliminată.',
  'schedule.error.gone': 'Schimbarea nu mai există. Am încărcat varianta actuală a programului.',
} as const satisfies Record<string, string>;

export const roFinishStatus = {
  'strength.finish.pending.waiting': 'Antrenamentul nu este încă confirmat.',
  'strength.finish.pending.confirmed': 'Antrenament confirmat.',
} as const satisfies Record<string, string>;

/** The text of an override removal key; `{name}` placeholders are filled from `params` (never parsed as markup). */
export function tScheduleRemove<K extends keyof typeof roScheduleRemove>(
  key: K,
  ...args: Params<typeof roScheduleRemove, K>
): string {
  return fill(roScheduleRemove[key], args[0]);
}

/** The text of a finish state key. */
export function tFinishStatus(key: keyof typeof roFinishStatus): string {
  return roFinishStatus[key];
}

// The shared exercise catalog offered when a person adds an exercise (Task 932). The equipment words are also the tags
// saved on the own exercise; `bodyweight`, `other` and a code not listed give no tag.
export const roExerciseCatalog = {
  'picker.catalog.title': 'Din catalog',
  'picker.catalog.attribution': 'Exerciții din Open Exercise Atlas, MoveKit (CC BY 4.0) și free-exercise-db.',
  'picker.catalog.equipmentFailed': 'Exercițiul a fost adăugat, dar echipamentul nu a fost salvat.',
  'picker.catalog.count.one': 'Un rezultat din catalog.',
  'picker.catalog.count.few': '{n} rezultate din catalog.',
  'picker.catalog.count.other': '{n} de rezultate din catalog.',
  'equipment.barbell': 'bară',
  'equipment.dumbbell': 'gantere',
  'equipment.band': 'bandă elastică',
  'equipment.bench': 'bancă',
  'equipment.machine': 'aparat',
  'equipment.cable': 'cablu',
  'equipment.kettlebell': 'kettlebell',
  'equipment.ez-bar': 'bară ez',
  'equipment.pull-up-bar': 'bară de tracțiuni',
  'equipment.exercise-ball': 'minge de exerciții',
  'muscle.abs': 'abdomen',
  'muscle.obliques': 'oblici',
  'muscle.core': 'trunchi',
  'muscle.chest': 'piept',
  'muscle.shoulders': 'umeri',
  'muscle.biceps': 'biceps',
  'muscle.triceps': 'triceps',
  'muscle.forearms': 'antebrațe',
  'muscle.neck': 'gât',
  'muscle.traps': 'trapez',
  'muscle.back': 'spate',
  'muscle.lats': 'dorsali',
  'muscle.upper-back': 'spate superior',
  'muscle.middle-back': 'mijlocul spatelui',
  'muscle.lower-back': 'lombari',
  'muscle.glutes': 'fesieri',
  'muscle.quadriceps': 'cvadriceps',
  'muscle.hamstrings': 'femurali',
  'muscle.adductors': 'adductori',
  'muscle.abductors': 'abductori',
  'muscle.hip-flexors': 'flexori ai șoldului',
  'muscle.calves': 'gambe',
  'muscle.tibialis': 'tibial anterior',
} as const satisfies Record<string, string>;

export function tExerciseCatalog(key: keyof typeof roExerciseCatalog): string {
  return roExerciseCatalog[key];
}

/** How many catalog matches are shown, in the Romanian plural form of the count. */
export function catalogCountText(count: number): string {
  const text = plural(count, {
    one: roExerciseCatalog['picker.catalog.count.one'],
    few: roExerciseCatalog['picker.catalog.count.few'],
    other: roExerciseCatalog['picker.catalog.count.other'],
  });
  return fill(text, { n: String(count) });
}

/** The Romanian words for the catalog's equipment codes, in the catalog's order. */
export function equipmentWords(codes: ReadonlyArray<string>): string[] {
  const words: Record<string, string> = roExerciseCatalog;
  return codes.flatMap((code) => words[`equipment.${code}`] ?? []);
}

/** The muscle codes the catalog states, as words; an unknown code is left out. */
export function muscleWords(codes: ReadonlyArray<string>): string[] {
  const words: Record<string, string> = roExerciseCatalog;
  return codes.flatMap((code) => words[`muscle.${code}`] ?? []);
}
