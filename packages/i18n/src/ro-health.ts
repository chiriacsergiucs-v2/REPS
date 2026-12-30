// Romanian text of the cycle tracking screens (Tasks 365, F-140). All PROPOSED, for the copy review, except the consent
// text (`health.consent.title` and the data, what, who and withdraw lines; version ro-2026-12-30), approved by the owner
// as drafted on 2026-12-30 (OA-13). Kept out of the merged `ro` table and loaded with the health chunks, so it leaves a
// build without F-140 (T-201).
import { fill, type Params } from './index.ts';

export const roHealth = {
  'health.title': 'Ciclu menstrual',
  // Consent version ro-2026-12-30 (private.health_cycle_text_version): a changed text needs a new version.
  'health.consent.title': 'Acord pentru datele ciclului menstrual',
  'health.consent.data':
    'Datele despre ciclul menstrual sunt date despre sănătate. Reps le păstrează doar dacă îți dai acordul explicit.',
  'health.consent.what':
    'Notezi începutul și sfârșitul menstruației, fluxul, simptomele și, dacă vrei, o notă. Din datele de început calculăm o estimare a următoarei menstruații. Estimarea nu este un sfat medical.',
  'health.consent.who': 'Le vezi tu. Un antrenor vede doar părțile pe care alegi să i le arăți și le poate doar citi.',
  'health.consent.withdraw':
    'Poți retrage acordul oricând. Atunci datele se ascund, partajarea se oprește, iar tu le poți șterge definitiv. Fără acest acord, restul aplicației funcționează la fel.',
  'health.consent.give': 'Sunt de acord',
  'health.consent.withdrawn':
    'Ai retras acordul. Datele sunt ascunse și nimeni nu le vede. Le poți șterge definitiv sau îți poți da din nou acordul.',
  'health.consent.withdrawAction': 'Retrage acordul',
  'health.consent.withdrawConfirm': 'Retragi acordul? Datele se ascund, iar partajarea cu antrenorul se oprește.',
  'health.deleteAll': 'Șterge definitiv datele ciclului',
  'health.deleteAllConfirm': 'Ștergi definitiv toate datele ciclului? Nu le poți recupera.',
  'health.deleteAllDone': 'Datele ciclului au fost șterse.',

  'health.estimate.title': 'Următoarea menstruație',
  'health.estimate.value': 'Estimare: {date}',
  'health.estimate.note': 'Este o estimare din datele notate, nu un sfat medical.',
  'health.estimate.none': 'Estimarea apare după ce notezi 3 începuturi de menstruație.',

  'health.entry.title': 'Notează o zi',
  'health.entry.date': 'Data',
  'health.entry.periodStart': 'Începutul menstruației',
  'health.entry.periodEnd': 'Sfârșitul menstruației',
  'health.entry.flow': 'Flux',
  'health.entry.symptoms': 'Simptome',
  'health.entry.note': 'Notă',
  'health.entry.save': 'Salvează ziua',
  'health.entry.saved': 'Ziua a fost salvată.',
  'health.entry.dateInvalid': 'Alege o dată care nu este în viitor.',
  'health.entry.empty': 'Alege cel puțin un detaliu pentru această zi.',

  'health.flow.none': 'Nespecificat',
  'health.flow.spotting': 'Pete',
  'health.flow.light': 'Redus',
  'health.flow.medium': 'Mediu',
  'health.flow.heavy': 'Abundent',

  'health.symptom.cramps': 'Crampe',
  'health.symptom.headache': 'Durere de cap',
  'health.symptom.bloating': 'Balonare',
  'health.symptom.fatigue': 'Oboseală',
  'health.symptom.mood_change': 'Schimbări de dispoziție',
  'health.symptom.breast_tenderness': 'Sensibilitate a sânilor',
  'health.symptom.back_pain': 'Durere de spate',
  'health.symptom.acne': 'Acnee',

  'health.history.title': 'Istoric',
  'health.history.empty': 'Nu ai notat încă nicio zi.',
  'health.history.flow': 'Flux: {flow}',
  'health.history.edit': 'Modifică',
  'health.history.delete': 'Șterge',
  'health.history.deleteConfirm': 'Ștergi ziua {date}?',

  'health.share.title': 'Partajare cu antrenorul',
  'health.share.none': 'Nu ai un antrenor conectat.',
  'health.share.off': 'Nu partajezi nimic cu {trainer}.',
  'health.share.start': 'Partajează cu {trainer}',
  'health.share.parts': 'Ce vede {trainer}',
  'health.share.dates': 'Datele menstruației (început și sfârșit)',
  'health.share.flow': 'Fluxul',
  'health.share.symptoms': 'Simptomele',
  'health.share.notes': 'Notele',
  'health.share.estimate': 'Estimarea următoarei menstruații',
  'health.share.daysHint': 'Dacă partajezi fluxul sau simptomele, se văd și zilele în care le-ai notat.',
  'health.share.save': 'Salvează partajarea',
  'health.share.stop': 'Oprește partajarea',
  'health.share.saved': 'Partajarea a fost salvată.',
  'health.share.chooseOne': 'Alege cel puțin o parte.',

  'health.trainer.empty': 'Nu există zile notate în ultimul an.',
  'health.trainer.periodStart': 'Început de menstruație',
  'health.trainer.periodEnd': 'Sfârșit de menstruație',
  'health.trainer.estimateNone': 'Încă nu există o estimare.',

  'health.failed': 'Nu s-a putut salva. Încearcă din nou.',
  'health.stale': 'Datele s-au schimbat între timp. Verifică și încearcă din nou.',
} as const;

export type HealthKey = keyof typeof roHealth;

export function tHealth<K extends HealthKey>(key: K, ...args: Params<typeof roHealth, K>): string {
  return fill(roHealth[key], args[0]);
}
