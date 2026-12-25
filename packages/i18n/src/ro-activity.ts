// Romanian text of the activity screen (SCR-062, Task 88; proposed here, for the copy review). Kept out of the merged
// `ro` table and loaded with the strength route chunk, so the start bundle stays within its budget (QG-18, D-481).
// Typed keys as `t()` (QG-07); the keys of `ActivityMessageKey` (strength model) are all defined here.
import { fill, type Params } from './index.ts';
export const roActivity = {
  'activity.title': 'Activitate',
  'activity.link': 'Activitate',
  'activity.intro': 'Notează activitățile tale de peste zi. Le vezi doar tu.',
  'activity.listTitle': 'Activitățile zilei',
  'activity.empty': 'Nicio activitate în această zi.',
  'activity.add': 'Adaugă activitate',
  'activity.form.newTitle': 'Activitate nouă',
  'activity.form.editTitle': 'Editează activitatea',
  'activity.field.date': 'Data',
  'activity.field.kind': 'Tip de activitate',
  'activity.field.minutes': 'Durată, minute',
  'activity.field.seconds': 'Durată, secunde',
  'activity.field.distance': 'Distanță, metri',
  'activity.field.steps': 'Pași',
  'activity.field.note': 'Notiță',
  'activity.measuresHint': 'Completează cel puțin una dintre durată, distanță sau pași.',
  'activity.summary.distance': 'Distanță {value} m',
  'activity.summary.steps': '{value} pas | {value} pași | {value} de pași',
  'activity.summary.minutes': '{value} min',
  'activity.summary.seconds': '{value} s',
  'activity.saved': 'Activitate salvată.',
  'activity.deleted': 'Activitate ștearsă.',
  'activity.deleteTitle': 'Ștergi această activitate?',
  'activity.deleteConfirm': 'Șterge activitatea',
  'activity.loadFailed': 'Activitățile nu s-au putut încărca.',
  'activity.notFound': 'Activitatea nu mai există.',
  'activity.dateInvalid': 'Alege o dată validă.',
  'activity.kindRequired': 'Scrie tipul activității.',
  'activity.kindTooLong': 'Tipul poate avea cel mult {max} de caractere.',
  'activity.noteTooLong': 'Notița poate avea cel mult {max} de caractere.',
  'activity.measuresRequired': 'Completează durata, distanța sau pașii.',
  'activity.notNegative': 'Valoarea nu poate fi negativă.',
  'activity.wholeNumber': 'Introdu un număr întreg.',
  'activity.number': 'Introdu un număr.',
} as const satisfies Record<string, string>;

export type ActivityKey = keyof typeof roActivity;

/** The text of an activity key chosen at run time (a problem key); params fill `{name}` placeholders, extras are ignored. */
export function tActivityText(key: ActivityKey, params?: Readonly<Record<string, string>>): string {
  return fill(roActivity[key], params);
}

/** The text of an activity key; `{name}` placeholders are filled from `params` (never parsed as markup). */
export function tActivity<K extends ActivityKey>(key: K, ...args: Params<typeof roActivity, K>): string {
  return fill(roActivity[key], args[0]);
}
