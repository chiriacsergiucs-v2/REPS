// Romanian keys of the serving controls (Task 194, PF-113, F-030) `food.serving.*`. Own table so the food tasks do not
// collide; merged into `ro`. All texts are PROPOSED here, for the copy review. The three message keys at the end are the
// ids `validateServing` and `servingPortion` return (model/serving.ts); no value or example serving is coded.
export const roFoodServing = {
  'food.serving.title': 'Porții măsurate',
  'food.serving.empty': 'Nu ai nicio porție salvată pentru acest aliment.',
  'food.serving.name': 'Numele porției',
  'food.serving.grams': 'Grame',
  'food.serving.save': 'Salvează porția',
  'food.serving.saved': 'Porția a fost salvată.',
  'food.serving.invalid': 'Verifică valorile introduse.',
  'food.serving.notFound': 'Alimentul nu mai există.',
  'food.serving.rowMeta': '{grams} g · {energy}',
  'food.serving.name.required': 'Scrie numele porției.',
  'food.serving.grams.positive': 'Introdu gramele ca număr mai mare decât 0.',
  'food.serving.basis.mass_only': 'Porțiile se salvează doar pentru alimente la 100 g.',
} as const satisfies Record<string, string>;
