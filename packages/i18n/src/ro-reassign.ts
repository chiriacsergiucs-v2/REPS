// Romanian text of the reassign screen (SCR-070, Task 245, F-054; proposed here, for the copy review). Kept out of the
// merged `ro` table and loaded with the strength route chunk, so the start bundle stays within its budget (QG-18, D-481).
// Typed keys as `t()` (QG-07). Plural forms are "one | few | other" (CLDR ro, `pluralCategory`).
import { fill, type Params } from './index.ts';
export const roReassign = {
  'strength.reassign.link': 'Mută seturi la alt exercițiu',
  'strength.reassign.title': 'Mută seturile',
  'strength.reassign.pick': 'Seturile de mutat',
  'strength.reassign.target': 'Exercițiul corect',
  'strength.reassign.noSets': 'Niciun set de mutat pentru acest exercițiu.',
  'strength.reassign.noneSelected': 'Alege cel puțin un set.',
  'strength.reassign.noTarget': 'Alege exercițiul corect.',
  'strength.reassign.nothingToMove': 'Toate seturile alese sunt deja la acest exercițiu.',
  'strength.reassign.preview': 'Previzualizează',
  'strength.reassign.previewTitle': 'Ce se schimbă',
  'strength.reassign.summary':
    'Se mută un set din „{from}” în „{to}”. | Se mută {n} seturi din „{from}” în „{to}”. | Se mută {n} de seturi din „{from}” în „{to}”.',
  'strength.reassign.unchanged': 'Datele, greutățile, unitățile și repetările rămân neschimbate.',
  'strength.reassign.already':
    'Un set ales este deja la acest exercițiu și rămâne cum este. | {n} seturi alese sunt deja la acest exercițiu și rămân cum sunt. | {n} de seturi alese sunt deja la acest exercițiu și rămân cum sunt.',
  'strength.reassign.notesTitle': 'Antrenamente cu notițe de la antrenor',
  'strength.reassign.notesIntro':
    'Notițele rămân neschimbate. Antrenamentele de mai jos vor fi marcate ca modificate după notiță.',
  'strength.reassign.notesItem': '{date}: o notiță | {date}: {n} notițe | {date}: {n} de notițe',
  'strength.reassign.notesFailed': 'Nu am putut verifica notițele antrenorului. Încearcă din nou.',
  'strength.reassign.notesChecking': 'Verificăm notițele antrenorului…',
  'strength.reassign.sending': 'Se trimite mutarea…',
  'strength.reassign.from': 'Din: {name}',
  'strength.reassign.notesNone': 'Niciun antrenament afectat nu are notițe de la antrenor.',
  'strength.reassign.confirm': 'Confirmă mutarea',
  'strength.reassign.edit': 'Schimbă alegerea',
  'strength.reassign.done': 'Am mutat un set. | Am mutat {n} seturi. | Am mutat {n} de seturi.',
  'strength.reassign.gone': 'Unele seturi nu mai există. Reîncarcă pagina și încearcă din nou.',
  'strength.reassign.toHistory': 'Vezi istoricul exercițiului',
  'strength.reassign.toWorkouts': 'Înapoi la antrenamente',
} as const satisfies Record<string, string>;

export type ReassignKey = keyof typeof roReassign;

/** The text of a reassign key; `{name}` placeholders are filled from `params` (never parsed as markup). */
export function tReassign<K extends ReassignKey>(key: K, ...args: Params<typeof roReassign, K>): string {
  return fill(roReassign[key], args[0]);
}
