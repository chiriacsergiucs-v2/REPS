// Romanian text of the body measurement screens (Task 357, Epic 134). All PROPOSED, for the copy review. Kept out of
// the merged `ro` table and loaded with the body route chunk, so it leaves a build without F-141 (T-201).
import { fill, type Params } from './index.ts';

export const roBody = {
  'body.measure.title': 'Măsurători',
  'body.measure.add': 'Adaugă o măsurătoare',
  'body.measure.edit': 'Modifică măsurătoarea',
  'body.measure.kind': 'Ce ai măsurat',
  'body.measure.kindRequired': 'Alege ce ai măsurat.',
  'body.measure.value': 'Valoare ({unit})',
  'body.measure.date': 'Data',
  'body.measure.save': 'Salvează',
  'body.measure.row': '{value} · {date}',
  'body.measure.empty': 'Încă nu ai măsurători.',
  'body.measure.editName': 'Modifică: {kind}, {value}, {date}',
  'body.measure.deleteName': 'Șterge: {kind}, {value}, {date}',
  'body.measure.editAction': 'Modifică',
  'body.measure.delete': 'Șterge',
  'body.measure.more': 'Arată mai multe',
  'body.measure.deleted': 'Măsurătoare ștearsă',
  'body.measure.undo': 'Anulează ștergerea',
  'body.kind.waist': 'Talie',
  'body.kind.hips': 'Șolduri',
  'body.kind.chest': 'Piept',
  'body.kind.upper_arm': 'Braț',
  'body.kind.thigh': 'Coapsă',
  'body.kind.neck': 'Gât',
  'body.kind.body_fat': 'Grăsime corporală',
  'body.error.value': 'Introdu un număr mai mare decât 0.',
  'body.error.valueTooLarge': 'Valoarea este prea mare.',
  'body.error.date': 'Alege o dată validă.',
  'body.error.stale': 'Măsurătoarea a fost modificată între timp. Verifică și încearcă din nou.',
  'body.error.notFound': 'Măsurătoarea nu mai există.',
  'body.error.consent': 'Ca să salvezi, dă acordul pentru datele de sănătate din Cont.',
  'body.error.offline': 'Nu există conexiune. Încearcă din nou.',
  'body.error.unconfirmed': 'Nu știm dacă s-a salvat. Încearcă din nou.',
  'body.error.signedOut': 'Sesiunea a expirat. Intră din nou în cont.',
  'body.error.generic': 'Acțiunea nu a reușit. Încearcă din nou.',
} as const;

export type BodyKey = keyof typeof roBody;

export function tBody<K extends BodyKey>(key: K, ...args: Params<typeof roBody, K>): string {
  return fill(roBody[key], args[0]);
}
