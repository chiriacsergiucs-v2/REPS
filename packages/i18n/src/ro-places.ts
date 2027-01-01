// Romanian text of the training places screen and of the place choice in the exercise picker (Task 294, F-052; SCR-110,
// drawing UI-186). The title, the intro, "Ales", the equipment heading, the note and the two buttons follow the drawing;
// the rest is PROPOSED, for the copy review. Kept out of the merged `ro` table and loaded with the strength route chunk, so
// it leaves a build without F-052 (T-201).
import { fill, type Params } from './index.ts';

export const roPlaces = {
  'strength.location.title': 'Locuri de antrenament',
  'strength.location.intro': 'Fiecare loc are propriul echipament. Alegerea unui loc filtrează exercițiile.',
  'strength.location.tags': '{n} etichetă de echipament | {n} etichete de echipament | {n} de etichete de echipament',
  'strength.location.chosen': 'Ales',
  'strength.location.equipment': 'Echipament la „{name}”',
  'strength.location.noTags': 'Locul nu are încă etichete.',
  'strength.location.note': 'Etichetele sunt text liber scris de tine; biblioteca pornește goală.',
  'strength.location.add': 'Adaugă un loc',
  'strength.location.addTag': 'Adaugă o etichetă',
  'strength.location.removeTag': 'Elimină eticheta: {tag}',
  'strength.location.name': 'Numele locului',
  'strength.location.tag': 'Eticheta',
  'strength.location.empty': 'Încă nu ai locuri de antrenament.',
  'strength.location.required': 'Scrie un nume.',
  'strength.location.tooLong': 'Textul este prea lung.',
  'strength.location.exists': 'Locul există deja: {name}',
  'strength.location.saved': 'Echipamentul a fost salvat.',
  'strength.location.tagRemoved': 'Eticheta „{tag}” a fost eliminată.',
  'strength.location.stale':
    'Între timp, locul a fost modificat. Am încărcat varianta actuală; modificarea ta nu a fost salvată.',
  'strength.location.loadFailed': 'Locurile nu au putut fi încărcate.',
  'strength.location.legend': 'Locul',
  'strength.location.rename': 'Redenumește locul',
  'strength.location.renameNamed': 'Redenumește: {name}',
  'strength.location.delete': 'Șterge locul',
  'strength.location.deleteNamed': 'Șterge: {name}',
  'strength.location.deleteConfirm': 'Se șterge „{name}”, cu etichetele și greutățile salvate pentru el.',
  'strength.location.deleted': 'Locul a fost șters.',
  'strength.location.all': 'Toate exercițiile',
  'strength.location.hidden':
    '{n} exercițiu ascuns: are nevoie de alt echipament. | {n} exerciții ascunse: au nevoie de alt echipament. | {n} de exerciții ascunse: au nevoie de alt echipament.',
} as const satisfies Record<string, string>;

export type PlacesKey = keyof typeof roPlaces;

/** The text of a places key; `{name}` placeholders are filled from `params` (never parsed as markup). */
export function tPlaces<K extends PlacesKey>(key: K, ...args: Params<typeof roPlaces, K>): string {
  return fill(roPlaces[key], args[0]);
}
