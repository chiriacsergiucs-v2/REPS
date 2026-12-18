// Romanian keys of the saved meals screen (Task 149, PF-005; SCR-066) `food.savedMeal.*`, the nutrient analysis screen
// (Task 154, PF-019; SCR-067) `food.analysis.*`, the suggestions card and routine editor (Task 197, PF-114; SCR-068)
// `food.suggestions.*` and `food.routine.*`, and the net-carbohydrate toggle (Task 305, PF-021) `food.netCarbs.*`.
// Own table so domain work does not collide; merged into `ro`. All texts are proposed here, for the copy review.
// Label-then-number copy, so no plural agreement is needed (RV3-012).
export const roFoodMore = {
  'food.savedMeal.title': 'Mese salvate',
  'food.savedMeal.saveAction': 'Salvează ca masă',
  'food.savedMeal.pickEntries': 'Ziua intrărilor',
  'food.savedMeal.name': 'Numele mesei',
  'food.savedMeal.nameRequired': 'Scrie un nume.',
  'food.savedMeal.linesRequired': 'Alege o intrare.',
  'food.savedMeal.saved': 'Masa a fost salvată.',
  'food.savedMeal.empty': 'Nu ai mese salvate.',
  'food.savedMeal.logTo': 'Înregistrează în ziua',
  'food.savedMeal.log': 'Înregistrează masa {name}',
  'food.savedMeal.logged': 'Masa {name} a fost înregistrată.',
  'food.analysis.title': 'Analiza nutrienților',
  'food.analysis.show': 'Arată analiza',
  'food.analysis.empty': 'Nu ai valori nutriționale în această perioadă.',
  'food.analysis.col.nutrient': 'Nutrient',
  'food.analysis.col.total': 'Total',
  'food.analysis.col.incomplete': 'Intrări fără valoare',
  'food.suggestions.heading': 'Sugestii',
  'food.suggestions.confirm': 'Adaugă {name}',
  'food.suggestions.edit': 'Editează {name}',
  'food.suggestions.dismiss': 'Sari peste {name}',
  'food.routine.title': 'Rutine de mâncare',
  'food.routine.empty': 'Nu ai rutine încă.',
  'food.routine.add': 'Adaugă o rutină',
  'food.routine.weekdays': 'Zilele sugestiei',
  'food.routine.active': 'Activă',
  'food.routine.inactive': 'oprită',
  'food.routine.needDay': 'Alege o zi.',
  'food.netCarbs.toggle': 'Arată carbohidrații neți',
  'food.netCarbs.label': 'Carbohidrați neți: {value}',
} as const satisfies Record<string, string>;
