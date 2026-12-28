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
  'detail.about': 'Despre exercițiu',
  'detail.notFound': 'Exercițiul nu mai este în catalog.',
  'detail.instructions': 'Instrucțiuni',
  'detail.unreviewed': 'Traducere neverificată.',
  'detail.illustrations': 'Ilustrații',
  'detail.illustrationsUnreviewed': 'Ilustrații generate cu AI, neverificate.',
  'detail.imageAlt': 'Ilustrație {n} din {total}: {name}',
  'detail.credit': 'Autor: {attribution}. Licență: {licence}.',
  'detail.movekitCredit': 'Exercise data by MoveKit',
  'detail.movekitLicence': 'Licența CC BY 4.0',
  'detail.imageSource': 'Sursa ilustrației',
  'detail.imageSourceFailed': 'Linkul nu a putut fi deschis.',
  'detail.licenceText': 'Textul licenței MIT',
  'detail.source': 'Sursa datelor: {source}',
  'detail.difficulty': 'Dificultate',
  'detail.category': 'Tip',
  'detail.mechanic': 'Mecanică',
  'detail.force': 'Forță',
  'detail.muscles': 'Mușchi principali',
  'detail.secondaryMuscles': 'Mușchi secundari',
  'detail.equipment': 'Echipament',
  'difficulty.beginner': 'începător',
  'difficulty.intermediate': 'intermediar',
  'difficulty.advanced': 'avansat',
  'category.strength': 'forță',
  'category.stretching': 'întindere',
  'category.plyometrics': 'pliometrie',
  'category.powerlifting': 'powerlifting',
  'category.olympic weightlifting': 'haltere olimpice',
  'category.cardio': 'cardio',
  'category.strongman': 'strongman',
  'mechanic.compound': 'compus',
  'mechanic.isolation': 'izolare',
  'force.push': 'împingere',
  'force.pull': 'tragere',
  'force.static': 'static',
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

/** The MIT licence in its own words (a licence is not translated), with the notice of the image. */
export function mitLicenceText(notice: string): string {
  return fill(
    `MIT License\n\n{notice}\n\nPermission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:\n\nThe above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.\n\nTHE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.`,
    { notice },
  );
}

export function catalogImageAlt(n: number, total: number, name: string): string {
  return fill(roExerciseCatalog['detail.imageAlt'], { n: String(n), total: String(total), name });
}

export function catalogCreditText(attribution: string, licence: string): string {
  return fill(roExerciseCatalog['detail.credit'], { attribution, licence });
}

const SOURCE_NAMES: Record<string, string> = {
  open_exercise_atlas: 'Open Exercise Atlas',
  movekit: 'MoveKit (CC BY 4.0)',
  free_exercise_db: 'free-exercise-db',
};

export function catalogSourceText(source: string): string {
  return fill(roExerciseCatalog['detail.source'], { source: SOURCE_NAMES[source] ?? source });
}

/** The stated facts of a catalog exercise, label and words; a fact the source lacks (or an unknown code) is left out. */
export function catalogFacts(exercise: {
  difficulty: string | null;
  category: string | null;
  mechanic: string | null;
  force: string | null;
  muscles: ReadonlyArray<string>;
  secondaryMuscles: ReadonlyArray<string>;
  equipment: ReadonlyArray<string>;
}): { label: string; value: string }[] {
  const words: Record<string, string> = roExerciseCatalog;
  const one = (kind: string, code: string | null): string => (code ? (words[`${kind}.${code}`] ?? '') : '');
  return [
    { label: roExerciseCatalog['detail.difficulty'], value: one('difficulty', exercise.difficulty) },
    { label: roExerciseCatalog['detail.category'], value: one('category', exercise.category) },
    { label: roExerciseCatalog['detail.mechanic'], value: one('mechanic', exercise.mechanic) },
    { label: roExerciseCatalog['detail.force'], value: one('force', exercise.force) },
    { label: roExerciseCatalog['detail.muscles'], value: muscleWords(exercise.muscles).join(', ') },
    { label: roExerciseCatalog['detail.secondaryMuscles'], value: muscleWords(exercise.secondaryMuscles).join(', ') },
    { label: roExerciseCatalog['detail.equipment'], value: equipmentWords(exercise.equipment).join(', ') },
  ].filter((fact) => fact.value !== '');
}
