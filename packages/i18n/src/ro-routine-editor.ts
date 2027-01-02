// Romanian text of the routine editor (F-010, Task 767). PROPOSED, for the copy review. Kept out of the merged `ro`
// table and loaded with the strength route chunk.
import { fill, type Params } from './index.ts';

export const roRoutineEditor = {
  'editor.newTitle': 'Rutină nouă',
  'editor.editTitle': 'Editează rutina',
  'editor.copyNote': 'Rutina a fost scrisă de altcineva. La salvare se face o copie a ta; originalul rămâne cum e.',
  'editor.name': 'Nume',
  'editor.day': 'Ziua',
  'editor.exercises': 'Exerciții',
  'editor.empty': 'Rutina nu are încă niciun exercițiu.',
  'editor.addExercise': 'Adaugă exercițiu',
  'editor.used': 'În rutină',
  'editor.sets': 'Serii',
  'editor.hold': 'Ținută (în secunde)',
  'editor.repsLow': 'Repetări, de la',
  'editor.repsHigh': 'Repetări, până la',
  'editor.secondsLow': 'Secunde, de la',
  'editor.secondsHigh': 'Secunde, până la',
  'editor.highHint': 'Lasă gol dacă e același număr.',
  'editor.rest': 'Pauză (secunde)',
  'editor.restHint': 'Poate rămâne gol.',
  'editor.moveUp': 'Mută mai sus',
  'editor.moveDown': 'Mută mai jos',
  'editor.remove': 'Elimină',
  'editor.named': '{action}: {name}',
  'editor.moved': 'Exercițiul „{name}” este acum pe poziția {position} din {total}.',
  'editor.removed': 'Exercițiul „{name}” a fost eliminat din rutină.',
  'editor.saved': 'Rutina a fost salvată.',
  'editor.unconfirmed': 'Nu am primit confirmarea. Apasă din nou „Salvează”. Până atunci, rutina nu se poate modifica.',
  'editor.back': 'Înapoi la rutine',
  'editor.stale': 'Între timp, rutina a fost modificată în altă parte. Nu am salvat nimic.',
  'editor.loadCurrent': 'Încarcă varianta actuală',
  'editor.loadCurrentHint': 'Varianta actuală înlocuiește ce ai scris aici.',
  'editor.deleted': 'Rutina a fost ștearsă. Nu am salvat nimic. Poți crea alta din „Rutinele mele”.',
  'editor.exercisesFailed': 'Exercițiile nu au putut fi încărcate.',
  'editor.notFound': 'Rutina nu mai există.',
  'editor.nameRequired': 'Scrie un nume pentru rutină.',
  'editor.nameTooLong': 'Numele poate avea cel mult 2.000 de caractere.',
  'editor.linesRequired': 'Adaugă cel puțin un exercițiu.',
  'editor.linesTooMany': 'O rutină poate avea cel mult 100 de exerciții.',
  'editor.weekdayInvalid': 'Alege din nou ziua.',
  'editor.exerciseUnknown': 'Un exercițiu din rutină nu mai este în lista ta. Elimină-l și alege altul.',
  'editor.setsInvalid': 'Serii: scrie un număr întreg între 1 și 100.',
  'editor.lowInvalid': 'De la: scrie un număr întreg între 1 și 1.000.',
  'editor.highInvalid': 'Până la: scrie un număr întreg între 1 și 1.000.',
  'editor.highBelowLow': '„Până la” nu poate fi mai mic decât „de la”.',
  'editor.restInvalid': 'Pauză: scrie un număr întreg între 1 și 86.400 sau lasă gol.',
} as const satisfies Record<string, string>;

export type RoutineEditorKey = keyof typeof roRoutineEditor;

/** The text of a routine editor key; `{name}` placeholders are filled from `params` (never parsed as markup). */
export function tRoutineEditor<K extends RoutineEditorKey>(key: K, ...args: Params<typeof roRoutineEditor, K>): string {
  return fill(roRoutineEditor[key], args[0]);
}
