// Romanian text of the community screens (Task 465, PF-059). All PROPOSED, for the copy review. Kept out of the merged
// `ro` table and loaded with the community route chunk, so it leaves a build that does not enable the feature (T-201).
import { fill, LOCALE, type Params } from './index.ts';

export const roScreensS2 = {
  'community.title': 'Comunitate',
  'community.audience': 'Rețetele publicate pot fi citite de oricine, și fără cont. Jurnalul tău rămâne privat.',
  'community.unverified': 'Textul este scris de autor. Reps nu îl verifică.',
  'community.write': 'Scrie o rețetă',
  'community.signIn': 'Intră în cont ca să comentezi, să salvezi sau să publici',
  'community.filter.label': 'Arată',
  'community.filter.all': 'Toate',
  'community.filter.saved': 'Salvate',
  'community.filter.followed': 'Urmărite',
  'community.filter.mine': 'Ale mele',
  'community.empty.all': 'Nu există încă rețete publicate.',
  'community.empty.saved': 'Nu ai salvat nicio rețetă.',
  'community.empty.followed': 'Nu există rețete de la autorii pe care îi urmărești.',
  'community.empty.mine': 'Nu ai scris încă nicio rețetă.',
  'community.anonymous': 'Autor fără nume',
  'community.untitled': 'Rețetă fără titlu',
  'community.status.draft': 'Ciornă',
  'community.status.published': 'Publicată',
  'community.status.hidden': 'Ascunsă',
  'community.post.title': 'Rețetă',
  'community.post.gone': 'Rețeta nu mai este disponibilă.',
  'community.post.edit': 'Editează rețeta',
  'community.post.save': 'Salvează',
  'community.post.unsave': 'Scoate din salvate',
  'community.post.follow': 'Urmărește autorul',
  'community.post.unfollow': 'Nu mai urmări autorul',
  'community.post.report': 'Raportează',
  'community.post.reported': 'Ai raportat această rețetă.',
  'community.report.title': 'Raportezi rețeta?',
  'community.report.reason': 'Motiv (opțional)',
  'community.report.send': 'Trimite raportarea',
  'community.report.done': 'Raportarea a fost trimisă.',
  'community.comments.title': 'Comentarii ({count})',
  'community.comments.empty': 'Niciun comentariu.',
  'community.comments.you': 'Tu',
  'community.comments.author': 'Autorul rețetei',
  'community.comments.other': 'Alt utilizator',
  'community.comments.label': 'Comentariul tău',
  'community.comments.send': 'Trimite comentariul',
  'community.composer.newTitle': 'Rețetă nouă',
  'community.composer.editTitle': 'Editează rețeta',
  'community.field.authorName': 'Nume afișat (opțional)',
  'community.field.authorNameHint': 'Numele din contul tău nu este preluat.',
  'community.field.title': 'Titlu',
  'community.field.body': 'Ingrediente și preparare',
  'community.composer.publish': 'Publică',
  'community.composer.saveDraft': 'Salvează ciorna',
  'community.composer.saveChanges': 'Salvează modificările',
  'community.composer.hide': 'Ascunde',
  'community.composer.delete': 'Șterge',
  'community.composer.hideTitle': 'Ascunzi rețeta?',
  'community.composer.hideBody': 'Modificările nesalvate se pierd.',
  'community.composer.deleteTitle': 'Ștergi rețeta?',
  'community.composer.deleteBody': 'Se șterg și comentariile. Nu poate fi recuperată.',
  'community.done.published': 'Rețeta a fost publicată.',
  'community.done.saved': 'Rețeta a fost salvată.',
  'community.done.hidden': 'Rețeta a fost ascunsă.',
  'community.done.deleted': 'Rețeta a fost ștearsă.',
  'community.error.required': 'Completează acest câmp.',
  'community.error.tooLong': 'Textul este prea lung: cel mult {max} de caractere.',
  'community.error.offline': 'Nu ești conectat la internet. Nimic nu s-a trimis.',
  'community.error.unconfirmed': 'Nu am primit confirmarea. Încearcă din nou.',
  'community.error.signedOut': 'Sesiunea a expirat. Intră din nou în cont.',
  'community.error.gone': 'Rețeta nu mai este disponibilă.',
  'community.error.changed':
    'Rețeta a fost modificată în altă parte. Deschide din nou rețeta ca să vezi versiunea nouă.',
  'community.error.invalid': 'Datele nu au fost acceptate. Verifică textul și încearcă din nou.',
  'community.error.failed': 'Acțiunea nu a reușit. Încearcă din nou.',
} as const;

export type ScreensS2Key = keyof typeof roScreensS2;

export function tCommunity<K extends ScreensS2Key>(key: K, ...args: Params<typeof roScreensS2, K>): string {
  return fill(roScreensS2[key], args[0]);
}

/** A count in ro-RO notation. */
export const formatCount = (count: number): string => new Intl.NumberFormat(LOCALE).format(count);
