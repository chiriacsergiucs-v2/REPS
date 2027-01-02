// Romanian text of the meal plan templates screen (F-144, Task 452). PROPOSED, for the copy review. Kept out of the merged
// `ro` table and loaded with the food chunk. It says nothing about results or health effects.
import { fill, type Params } from './index.ts';

export const roPlanTemplates = {
  'planTemplates.title': 'Șabloane de plan',
  'planTemplates.intro': 'Alege un șablon și săptămâna. Vezi ciorna înainte să o activezi.',
  'planTemplates.link': 'Pornește de la un șablon',
  'planTemplates.choose': 'Șablon',
  'planTemplates.empty': 'Nu există șabloane de plan.',
  'planTemplates.goal.lose': 'Slăbire',
  'planTemplates.goal.maintain': 'Menținere',
  'planTemplates.goal.gain': 'Creștere în masă',
  'planTemplates.detail': 'Obiectiv: {goal} · Mese pe zi: {meals}',
  'planTemplates.meals': 'Mese pe zi: {meals}',
  'planTemplates.order.3': 'Mesele șablonului, în ordine: mic dejun, prânz, cină.',
  'planTemplates.order.4': 'Mesele șablonului, în ordine: mic dejun, prânz, gustare, cină.',
  'planTemplates.order.5': 'Mesele șablonului, în ordine: mic dejun, gustare, prânz, gustare, cină.',
  'planTemplates.scaled': 'Porțiile vor fi ajustate la obiectivul tău de {energy} pe zi.',
  'planTemplates.unscaled': 'Nu ai un obiectiv în kcal. Porțiile rămân cele din șablon.',
  'planTemplates.submit': 'Creează ciorna',
  'planTemplates.needTemplate': 'Alege un șablon.',
  'planTemplates.draft': 'Planul pentru săptămâna din {date}',
  'planTemplates.replaceTitle': 'Înlocuiești planul săptămânii din {date}?',
  'planTemplates.replaceBody': 'Toate mesele din el vor fi înlocuite, inclusiv cele blocate.',
  'planTemplates.replaceConfirm': 'Înlocuiește planul',
  'planTemplates.trainer':
    'Săptămâna aleasă are planul antrenorului, care nu poate fi înlocuit. Alege cealaltă săptămână.',
  'planTemplates.changed': 'Între timp, planul săptămânii s-a schimbat. Nu am înlocuit nimic. Încearcă din nou.',
  'planTemplates.slots':
    'Șablonul are {meals} mese pe zi, iar tu ai {slots}. Adaugă mesele lipsă în jurnal, la „Mese”, în ordinea șablonului, sau alege un șablon cu mai puține mese.',
  'planTemplates.slotsLink': 'Vezi mesele din jurnal',
  'planTemplates.gone': 'Șablonul nu mai există. Alege altul.',
  'planTemplates.unconfirmed': 'Nu am primit confirmarea. Apasă din nou „Creează ciorna”.',
  'planTemplates.active': 'Planul este activ.',
} as const satisfies Record<string, string>;

export type PlanTemplatesKey = keyof typeof roPlanTemplates;

/** The text of a plan templates key; `{name}` placeholders are filled from `params` (never parsed as markup). */
export function tPlanTemplates<K extends PlanTemplatesKey>(key: K, ...args: Params<typeof roPlanTemplates, K>): string {
  return fill(roPlanTemplates[key], args[0]);
}
