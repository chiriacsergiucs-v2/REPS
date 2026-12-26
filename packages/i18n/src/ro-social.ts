// Romanian text of the friends and support group screens (Task 406, Epic 177). All PROPOSED, for the copy review. Kept
// out of the merged `ro` table and loaded with the social route chunk, so it leaves a build without F-139 (T-201).
import { fill, type Params } from './index.ts';

export const roSocial = {
  'social.friends.title': 'Prieteni și grupuri',
  'social.friends.heading': 'Prieteni',
  'social.friends.empty': 'Încă nu ai prieteni adăugați.',
  'social.friends.unnamed': 'Prieten fără nume afișat',
  'social.friends.incoming': 'Cerere primită',
  'social.friends.outgoing': 'Cerere trimisă',
  'social.friends.accept': 'Acceptă',
  'social.friends.decline': 'Refuză',
  'social.friends.cancel': 'Anulează cererea',
  'social.friends.remove': 'Elimină prietenul',
  'social.friends.removeConfirm': 'Elimini acest prieten?',
  'social.friends.shareName': 'Arată-i numele meu',
  'social.friends.privacy': 'Prietenii nu îți văd jurnalul. Cel mult îți pot vedea numele, dacă alegi.',
  'social.code.title': 'Codul tău de prieten',
  'social.code.hint': 'Trimite codul doar cuiva pe care vrei să îl adaugi.',
  'social.code.show': 'Arată codul meu',
  'social.request.title': 'Adaugă un prieten',
  'social.request.code': 'Codul prietenului',
  'social.request.send': 'Trimite cererea',
  'social.request.sent': 'Cererea a fost trimisă.',
  'social.request.required': 'Scrie codul.',
  'social.request.notFound': 'Codul nu a fost găsit.',
  'social.request.own': 'Acesta este codul tău.',
  'social.request.linked': 'Există deja o legătură sau o cerere cu această persoană.',
  'social.group.heading': 'Grupuri de sprijin',
  'social.group.empty': 'Nu faci parte din niciun grup.',
  'social.group.name': 'Numele grupului',
  'social.group.create': 'Creează grupul',
  'social.group.nameRequired': 'Scrie un nume.',
  'social.group.nameTooLong': 'Numele este prea lung.',
  'social.group.join': 'Intră în grup',
  'social.group.decline': 'Refuză invitația',
  'social.group.invited': 'Ai o invitație',
  'social.group.owner': 'Administrator',
  'social.group.member': 'Membru',
  'social.group.pending': 'Invitat',
  'social.group.me': 'Tu',
  'social.group.members': 'Membri',
  'social.group.invite': 'Invită: {name}',
  'social.group.invitedDone': 'Invitația a fost trimisă.',
  'social.group.already': 'Persoana este deja în grup sau invitată.',
  'social.group.leave': 'Ieși din grup',
  'social.group.delete': 'Șterge grupul',
  'social.group.leaveConfirm': 'Ieși din acest grup?',
  'social.group.deleteConfirm': 'Ștergi grupul pentru toți membrii?',
  'social.group.notFound': 'Grupul nu a fost găsit.',
  'social.failed': 'Acțiunea nu a reușit. Încearcă din nou.',
  'social.back': 'Înapoi la prieteni',
} as const;

export type SocialKey = keyof typeof roSocial;

export function tSocial<K extends SocialKey>(key: K, ...args: Params<typeof roSocial, K>): string {
  return fill(roSocial[key], args[0]);
}
