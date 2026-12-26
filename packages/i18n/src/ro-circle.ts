// Romanian keys of Care Circle (Task 391). Own table and subpath, so a build without it carries none of it. All wording
// is PROPOSED, for the copy review: no drawing shows these screens.
import { fill, type Params } from './index.ts';

export const roCircle = {
  'circle.title': 'Cerc de îngrijire',
  'circle.empty': 'Nu faci parte din niciun cerc.',
  'circle.profile': 'Profil copil {n}',
  'circle.myRole': 'Rolul tău: {role}',
  'circle.create': 'Creează un profil de copil',
  'circle.role': 'Rolul (de exemplu: părinte, bunic, bonă)',
  'circle.join': 'Intră într-un cerc',
  'circle.code': 'Codul primit',
  'circle.joinAction': 'Intră',
  'circle.log.feeding': 'Înregistrează o masă',
  'circle.log.nappy': 'Înregistrează un scutec',
  'circle.kind.feeding': 'Masă',
  'circle.kind.nappy': 'Scutec',
  'circle.events': 'Evenimente',
  'circle.noEvents': 'Nu există evenimente.',
  'circle.eventsCapped': 'Sunt afișate doar ultimele {n} de evenimente.',
  'circle.recordedBy': 'Înregistrat de: {role}',
  'circle.recordedByMe': 'Înregistrat de tine ({role})',
  'circle.invite': 'Invită un îngrijitor',
  'circle.invite.read': '{kind}: poate vedea',
  'circle.invite.write': '{kind}: poate înregistra',
  'circle.invite.action': 'Creează codul',
  'circle.invite.code': 'Codul, afișat o singură dată și valabil 7 zile:',
  'circle.invite.again': 'Codul nu mai poate fi afișat. Creează altul.',
  'circle.saved': 'Salvat.',
  'circle.members': 'Membri și invitații',
  'circle.members.empty': 'Nu există alți membri sau invitații.',
  'circle.members.invited': 'Invitație în așteptare: {role}',
  'circle.members.remove': 'Elimină',
  'circle.members.removeConfirm': 'Elimini membrul cu rolul „{role}”?',
  'circle.members.cancelInvite': 'Anulează invitația',
  'circle.members.cancelInviteConfirm': 'Anulezi invitația pentru rolul „{role}”?',
  'circle.leave': 'Ieși din cerc',
  'circle.leaveConfirm': 'Ieși din acest cerc?',
  'circle.event.delete': 'Șterge',
  'circle.event.deleteName': 'Șterge: {kind}, {when}',
  'circle.event.deleteConfirm': 'Ștergi această înregistrare?',
  'circle.delete': 'Șterge profilul copilului',
  'circle.deleteConfirm': 'Ștergi profilul copilului, cercul și toate evenimentele? Nu se poate anula.',
  'circle.error.consent':
    'Tutorele copilului trebuie să accepte prelucrarea datelor de sănătate înainte de a salva evenimente.',
  'circle.error.circlesFull': 'Ai atins limita de 5 profiluri de copil.',
  'circle.error.invitationsFull': 'Ai atins limita de 20 de invitații în așteptare. Anulează una.',
  'circle.error.doubleEntry': 'Există deja o înregistrare foarte apropiată de aceasta.',
  'circle.error.invitationInvalid': 'Codul nu este valabil.',
  'circle.error.invitationExpired': 'Codul a expirat. Cere altul.',
  'circle.error.alreadyMember': 'Faci deja parte din acest cerc.',
  'circle.error.role': 'Scrie un rol de cel mult 64 de caractere.',
  'circle.error.permissions': 'Alege cel puțin o permisiune.',
  'circle.error.notFound': 'Cercul nu a fost găsit.',
  'circle.error.offline': 'Nu ești conectat la internet.',
  'circle.error.generic': 'Nu s-a putut salva. Încearcă din nou.',
} as const satisfies Record<string, string>;

/** The text of a circle key; `{name}` placeholders are filled from `params` (never parsed as markup). */
export function tCircle<K extends keyof typeof roCircle>(key: K, ...args: Params<typeof roCircle, K>): string {
  return fill(roCircle[key], args[0]);
}
