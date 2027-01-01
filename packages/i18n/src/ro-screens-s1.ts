// Romanian text of the Today checklist (Task 448) and the body-stat calculator (Task 349). All PROPOSED, for the copy
// review. Kept out of the merged `ro` table and loaded with the screens that use it.
import { fill, type Params } from './index.ts';

export const roScreensS1 = {
  'plan.today.title': 'Lista de azi',
  'plan.today.empty': 'Nu ai nimic în lista de azi.',
  'plan.today.list': 'Mese și antrenamente de azi',
  'plan.today.progress': '{done} din {total} făcute',
  'plan.item.meal': 'Masă',
  'plan.item.workout': 'Antrenament',
  'plan.item.planned': 'Planificat',
  'plan.item.done': 'Făcut',
  'plan.item.skipped': 'Sărit',
  'plan.item.status': '{kind} · {state}',
  'plan.item.action': '{action}: {item}',
  'plan.add.title': 'Adaugă în listă',
  'plan.add.kind': 'Ce adaugi',
  'plan.add.label': 'Denumire',
  'plan.add.save': 'Adaugă',
  'plan.error.label': 'Scrie o denumire.',
  'plan.error.labelTooLong': 'Denumirea este prea lungă.',
  'plan.error.stale': 'Elementul a fost modificat între timp. Verifică și încearcă din nou.',
  'plan.error.notFound': 'Elementul nu mai există.',
  'plan.error.unconfirmed': 'Nu știm dacă s-a salvat. Încearcă din nou.',
  'calc.title': 'Calculator corporal',
  'calc.note': 'Valorile sunt estimări și nu se salvează.',
  'calc.age': 'Vârsta (ani)',
  'calc.height': 'Înălțimea (cm)',
  'calc.weight': 'Greutatea (kg)',
  'calc.sex': 'Sex',
  'calc.sex.male': 'Masculin',
  'calc.sex.female': 'Feminin',
  'calc.effort': 'Nivel de activitate (factor)',
  'calc.effort.1.2': 'Sedentar (1,2)',
  'calc.effort.1.375': 'Ușor activ (1,375)',
  'calc.effort.1.55': 'Moderat activ (1,55)',
  'calc.effort.1.725': 'Foarte activ (1,725)',
  'calc.effort.1.9': 'Extrem de activ (1,9)',
  'calc.submit': 'Calculează',
  'calc.results': 'Rezultate',
  'calc.bmi': 'Indice de masă corporală (IMC)',
  'calc.bmr': 'Metabolism bazal',
  'calc.tdee': 'Necesar caloric zilnic',
  'calc.kcal': '{value} kcal pe zi',
  'calc.error.age': 'Introdu vârsta în ani, un număr întreg mai mare decât 0.',
  'calc.error.number': 'Introdu un număr mai mare decât 0.',
  'calc.error.sex': 'Alege sexul.',
  'calc.error.effort': 'Alege nivelul de activitate.',
  'calc.error.noEstimate': 'Nu putem face o estimare din aceste valori. Verifică-le.',
} as const;

export type ScreensS1Key = keyof typeof roScreensS1;

export function tS1<K extends ScreensS1Key>(key: K, ...args: Params<typeof roScreensS1, K>): string {
  return fill(roScreensS1[key], args[0]);
}
