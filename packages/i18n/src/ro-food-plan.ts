// Romanian text of the weekly meal plan screen and of its review (Tasks 172, 175; F-109, F-113; SCR-082 and SCR-086,
// drawings UI-158 and UI-162): every text is a drawing's but those marked not drawn
// and the last.
// Kept out of the merged `ro` table and loaded with the food chunk (QG-18, D-481), so it leaves a build without F-109 (T-201).
import { fill, type Params } from './index.ts';

export const roFoodPlan = {
  'food.plan.wholeWeek': 'Toată săptămâna',
  'food.plan.new': 'Plan nou',
  'food.plan.title': 'Plan săptămânal',
  'food.plan.draft': 'Ciornă',
  // Drawn on SCR-086 (UI-162).
  'food.plan.review': 'Revizuiește planul',
  'food.plan.reviewHint': 'Schimbă o masă sau blochează-o ca să rămână la fel.',
  'food.plan.lock': 'Blochează',
  'food.plan.swap': 'Schimbă',
  'food.plan.locked': 'Blocat',
  // Not drawn: the unlock control beside "Blocat" (Question 859).
  'food.plan.unlock': 'Deblochează',
  'food.plan.dayEmpty': 'Nu e planificat nimic încă',
  'food.plan.weekEmpty': 'Nu e planificat nimic săptămâna aceasta.',
  'food.plan.nothingToSave': 'Adaugă o masă ca să poți salva planul.',
  'food.plan.save': 'Salvează planul',
  'food.plan.add': 'Adaugă o masă în plan',
  // The text of `form.choiceNeeded`, not imported: its table carries activity texts, which would reach a build
  // without F-018 (T-201).
  'food.plan.choiceNeeded': 'Alege o opțiune.',
  // Announced when a meal joins the plan or an item the grocery list. The text of `a11y.waterAdded`, for the same reason.
  'food.plan.added': 'Adăugat: {item}',
  // Owner, 2026-12-24 (audit S16).
  'food.plan.addedUnsaved': 'Masă adăugată. Salvează planul ca să o păstrezi.',
  // Owner, 2026-12-24 (audit S19).
  'food.plan.noSwap': 'Nu există alte rețete.',
  // Owner, 2026-12-24 (audit S22).
  'food.plan.days': 'Zile',
  // Owner, 2026-12-24 (audit S20).
  'food.plan.deletedSlot': 'O masă din plan a fost ștearsă. Blochează alimentul în revizuire ca să poți salva.',
  // Owner, 2026-12-24 (audit S21).
  'food.plan.activate': 'Activează planul',
  // Owner, 2026-12-24 (audit S15).
  'food.plan.saved': 'Planul a fost salvat.',
  // Plan generator screens (Tasks 318, 320, 322; F-110, F-112, F-129).
  'food.plan.generate.title': 'Plan nou',
  'food.plan.generate.week': 'Săptămâna',
  'food.plan.generate.thisWeek': 'Săptămâna aceasta',
  'food.plan.generate.nextWeek': 'Săptămâna viitoare',
  'food.plan.generate.targets': 'Ținte pe zi',
  'food.plan.generate.fromGoal': '{energy} · proteine {protein} g · carbohidrați {carbs} g',
  'food.plan.generate.noGoal': 'Nu ai un obiectiv. Adaugă unul în Obiective.',
  'food.plan.generate.goals': 'Obiective',
  'food.plan.generate.goalIncomplete': 'Obiectivul tău nu are proteine și carbohidrați. Completează-le în Obiective.',
  'food.plan.generate.energy': 'Energie (kcal)',
  'food.plan.generate.protein': 'Proteine (g)',
  'food.plan.generate.carbs': 'Carbohidrați (g)',
  'food.plan.generate.dayTypes': 'Tipul fiecărei zile',
  'food.plan.generate.hard': 'Antrenament greu',
  'food.plan.generate.easy': 'Antrenament ușor',
  'food.plan.generate.rest': 'Odihnă',
  'food.plan.generate.recipes': 'Rețete pentru {meal}',
  'food.plan.generate.noRecipes': 'Nu ai rețete încă.',
  'food.plan.generate.portion': 'Porție {recipe} (g)',
  'food.plan.generate.unchecked': 'Planul nu verifică alergenii și nu calculează porțiile: tu le alegi.',
  'food.plan.generate.submit': 'Generează planul',
  'food.plan.generate.preview': 'Propunere',
  'food.plan.generate.day': '{day}, {date}',
  'food.plan.generate.dayTarget': '{energy} · proteine {protein} g · carbohidrați {carbs} g · grăsimi {fat} g',
  'food.plan.generate.meal': '{meal}: {recipe}, {grams} g',
  'food.plan.generate.save': 'Salvează planul ca ciornă',
  'food.plan.generate.saved': 'Planul a fost salvat ca ciornă.',
  'food.plan.generate.exists': 'Săptămâna are deja un plan. Alege altă săptămână sau modifică planul.',
  'food.plan.generate.open': 'Deschide planul săptămânal',
  'food.plan.generate.needTargets': 'Completează energia, proteinele și carbohidrații cu numere mai mari ca zero.',
  'food.plan.generate.needDayTypes': 'Alege tipul fiecărei zile.',
  'food.plan.generate.needPortions': 'Completează o porție mai mare ca zero pentru fiecare rețetă aleasă.',
  'food.plan.generate.unit': 'Planul se poate genera doar cu un obiectiv în kcal.',
  'food.plan.generate.conflict': 'Proteinele și carbohidrații depășesc energia într-o zi de tipul „{dayType}”.',
  'food.plan.generate.tooFewMeals': 'Ai nevoie de cel puțin 3 mese pe zi.',
  'food.plan.generate.nonePlanned': 'Alege cel puțin o masă.',
  'food.plan.generate.noRecipeFor': 'Alege cel puțin o rețetă pentru {meal}.',
  'food.plan.generate.ruleMissing': 'Lipsește regula pentru acest obiectiv: alege tipul fiecărei zile.',
  // Task 318 (F-110).
  'food.plan.training.title': 'Plan după antrenament',
  'food.plan.training.intro': 'Planul ține cont de zilele tale de antrenament.',
  'food.plan.training.empty': 'Nu ai un program de antrenament. Alege manual tipul fiecărei zile.',
  'food.plan.training.failed': 'Programul de antrenament nu a putut fi citit. Alege manual tipul fiecărei zile.',
  // Task 320 (F-112).
  'food.plan.slots.title': 'Mesele din plan',
  'food.plan.slots.intro': 'Alege mesele pe care vrei să le planifici. Restul rămân libere.',
  'food.plan.slots.cell': '{day}, {meal}',
  'food.plan.slots.all': 'Alege toate mesele',
  // Task 323.
  'food.plan.diary.add': 'Adaugă ziua în jurnal',
  'food.plan.diary.confirm': 'Adaugi mesele planificate din {day} în jurnal?',
  'food.plan.diary.confirmAction': 'Adaugă în jurnal',
  'food.plan.diary.done': 'Mesele au fost adăugate în jurnal.',
  'food.plan.diary.noValues': 'Masa {line} nu are valori complete. Nimic nu a fost adăugat.',
} as const satisfies Record<string, string>;

export type FoodPlanKey = keyof typeof roFoodPlan;

/** The text of a meal plan key; `{name}` placeholders are filled from `params` (never parsed as markup). */
export function tPlan<K extends FoodPlanKey>(key: K, ...args: Params<typeof roFoodPlan, K>): string {
  return fill(roFoodPlan[key], args[0]);
}
