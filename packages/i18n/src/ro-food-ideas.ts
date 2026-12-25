// Romanian keys of the meal ideas screen (Task 315, PF-056; UI-166, SCR-090) `food.ideas.*`. Own table so the food tasks
// do not collide; merged into `ro`. All texts are PROPOSED here, for the copy review (the heading, the intro and
// "Rămas azi" follow the drawing UI-166). The `invalid.*`, `unitMismatch`, `unauthenticated`, `transport` and `empty`
// ids are the ones `mealIdeasMessageKey` returns (model/ideas.ts). The drawing's "Adaugă" and "Filtrează" actions and
// the preparation time are not built (out of the task: no saving, no filters, no time field in the data).
export const roFoodIdeas = {
  'food.ideas.link': 'Idei de mese',
  'food.ideas.title': 'Idei de mese',
  'food.ideas.intro': 'Mese care se încadrează în energia rămasă pentru ziua aleasă.',
  'food.ideas.remainingTitle': 'Rămas în ziua aleasă',
  'food.ideas.remaining': '{energy} rămase',
  'food.ideas.listLabel': 'Mese potrivite',
  'food.ideas.portions':
    '{energy} pe porție · {n} porție | {energy} pe porție · {n} porții | {energy} pe porție · {n} de porții',
  'food.ideas.noGoal': 'Stabilește un obiectiv de energie ca să vezi ideile care se potrivesc zilei.',
  'food.ideas.otherUnit': 'Rețete în cealaltă unitate de energie, nefolosite aici: {n}',
  'food.ideas.empty': 'Nicio idee de masă nu se potrivește energiei rămase.',
  'food.ideas.invalid.journalDate': 'Ziua aleasă nu este validă.',
  'food.ideas.invalid.energyUnit': 'Unitatea de energie a obiectivului nu este validă.',
  'food.ideas.invalid.limitEnergy': 'Limita de energie a obiectivului nu este validă.',
  'food.ideas.unitMismatch':
    'Ziua are intrări în altă unitate de energie decât obiectivul. Valorile nu se convertesc, deci ideile nu pot fi calculate.',
  'food.ideas.unauthenticated': 'Sesiunea a expirat. Intră din nou în cont.',
  'food.ideas.transport': 'Ideile nu s-au putut încărca. Încearcă din nou.',
} as const satisfies Record<string, string>;
