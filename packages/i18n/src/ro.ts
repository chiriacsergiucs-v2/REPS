// The Romanian key table (ADR-014, QG-07). Keys and texts come from docs/flow-05/screens.md › Copy register; a key
// marked "proposed here" is not in the register yet and is listed in the FLOW 11 report for the copy review.
// `Key` is derived from this object, so an unknown key fails `pnpm typecheck`.
import { roCoaching } from './ro-coaching.ts';
import { roCoachingTags } from './ro-coaching-tags.ts';
import { roCoachingQuestionnaire } from './ro-coaching-questionnaire.ts';
import { roOnboarding } from './ro-onboarding.ts';
import { roFoodMore } from './ro-food-more.ts';
import { roFoodCatalog } from './ro-food-catalog.ts';
import { roFoodCatalogIssue } from './ro-food-catalog-issue.ts';
import { roScanFallback } from './ro-scan-fallback.ts';
import { roCamera } from './ro-camera.ts';
import { roFoodReport } from './ro-food-report.ts';
import { roFood } from './ro-food.ts';
import { roFoodIdeas } from './ro-food-ideas.ts';
import { roFoodPersonal } from './ro-food-personal.ts';
import { roFoodServing } from './ro-food-serving.ts';
import { roHistory } from './ro-history.ts';
import { roImportUndo } from './ro-import-undo.ts';
import { roIdentity } from './ro-identity.ts';
import { roDashboard } from './ro-dashboard.ts';
import { roJournal } from './ro-journal.ts';
import { roLegal } from './ro-legal.ts';
import { roMobile } from './ro-mobile.ts';
import { roSecurity } from './ro-security.ts';
import { roStrength } from './ro-strength.ts';
import { roStrengthSchedule } from './ro-strength-schedule.ts';
import { roTransfer } from './ro-transfer.ts';
import { roWeekly } from './ro-weekly.ts';

const roBase = {
  // Screen-reader names that tell repeated buttons apart, on web and mobile (audit L-35, L-46).
  'a11y.itemAction': '{action}: {item}',
  'a11y.ordinalItem': '{item}, numărul {n}',
  'a11y.setItem': 'setul {n}, {summary}, {exercise}',
  'shell.skip': 'Sari la conținut',
  'shell.homeLink': 'Reps — Astăzi',
  // The wordmark [B:885]; brand text, set in the UI font (the Reps design-system artifact).
  'shell.wordmark': 'Reps',
  'account.cycle': 'Ciclu menstrual',
  'nav.progress': 'Progres',
  'progressHub.title': 'Progres',
  'nav.journal': 'Astăzi',
  'nav.food': 'Alimentație',
  'nav.workouts': 'Antrenament',
  'nav.connections': 'Conexiuni',
  'nav.account': 'Cont',
  'nav.signIn': 'Intră în cont',
  // Proposed here (G-109, G-115): the name of the CMP-003 navigation landmark, distinct from screen navigation.
  'nav.primary': 'Navigare principală',
  'notFound.title': 'Pagina nu există.',
  'notFound.home': 'Mergi la jurnal',
  'account.restAlert': 'Alertă la finalul pauzei',
  'action.back': 'Înapoi',
  'action.cancel': 'Anulează',
  'dialog.discard.title': 'Renunți la modificări?',
  'dialog.discard.confirm': 'Renunță',
  'dialog.discard.keep': 'Continuă editarea',
  'action.close': 'Închide',
  'action.continue': 'Continuă',
  'action.retry': 'Încearcă din nou',
  'action.showMore': 'Arată mai multe',
  'state.loading': 'Se încarcă…',
  'state.saving': 'Se salvează…',
  'state.unconfirmed': 'Neconfirmat încă',
  'state.truncated': 'Lista este prea lungă pentru a fi afișată integral.',
  'state.truncatedPeriod': 'Lista este prea lungă pentru a fi afișată integral. Restrânge perioada.',
  'state.savedOnDevice': 'Salvat pe acest dispozitiv',
  'error.generic': 'Ceva nu a funcționat. Încearcă din nou.',
  'error.linkFailed': 'Linkul nu a putut fi deschis.',
  /** proposed here: a save resent at launch and refused by the server (D-427). */
  'save.refused':
    'O modificare rămasă de trimis nu a fost acceptată și nu s-a salvat. Verifică datele și salvează din nou.',
  'error.denied': 'Nu mai ai acces la aceste date.',
  'banner.offline': 'Fără conexiune — se afișează ultimele date încărcate',
  'error.offlineAction': 'Fără conexiune. Încearcă din nou când ai internet.',
  'error.offlineWrite': 'Fără conexiune. Modificarea nu a fost trimisă. Încearcă din nou când ai internet.',
  'auth.expired': 'Sesiunea a expirat. Intră din nou în cont.',
  'auth.title': 'Intră în cont sau creează unul',
  'auth.product': 'Reps este jurnalul tău de nutriție și antrenament. Antrenorul îl vede doar cu acordul tău.',
  'auth.invitationContext': 'Intră în cont ca să vezi invitația.',
  'auth.email.label': 'Adresa de e-mail',
  'auth.email.invalid': 'Scrie o adresă de e-mail validă.',
  'auth.sendCode': 'Trimite codul',
  'auth.codeSent':
    'Am trimis un e-mail la {email}. Deschide linkul din el pe acest dispozitiv sau scrie codul, dacă îl conține.',
  'auth.code.label': 'Codul primit pe e-mail',
  // Proposed here (WP-026): SCR-001 checks "code non-empty digits" but the copy register has no text for it.
  'auth.code.invalid': 'Scrie codul primit pe e-mail, doar cifre.',
  'auth.verify': 'Intră în cont',
  'auth.resend': 'Trimite alt cod',
  'auth.changeEmail': 'Schimbă adresa',
  'auth.failed': 'Codul nu este corect sau a expirat. Verifică-l sau cere alt cod.',
  'auth.link.failed': 'Linkul nu a mai putut fi folosit. Cere un cod nou.',
  'auth.tooMany': 'Prea multe încercări. Încearcă mai târziu.',
  // A sign-in link of another account than the one on this device (ADR-007 R-04).
  'auth.link.title': 'Schimbi contul?',
  'auth.link.body': 'Linkul din e-mail este pentru {email}. Acum folosești contul {current}.',
  'auth.link.switch': 'Schimbă contul',
  // The same link on a device with no session that did not ask for it (ADR-050).
  'auth.link.openTitle': 'Intri în cont?',
  'auth.link.openBody': 'Linkul din e-mail este pentru {email}.',
  'auth.link.cancel': 'Anulează',
  'conn.haveCode': 'Am un cod de invitație',
  'account.title': 'Cont',
  'account.signedInAs': 'Cont: {email}',
  'account.group.data': 'Datele mele',
  'account.group.social': 'Social și antrenor',
  'account.group.health': 'Sănătate',
  'account.group.settings': 'Aspect și setări',
  'account.group.about': 'Despre',
  'account.reminders': 'Mementouri de masă',
  'account.import': 'Importă dintr-o foaie de calcul (CSV)',
  'account.export': 'Exportă datele mele',
  'account.signOut': 'Ieși din cont',
  'account.signOutDraft':
    'Antrenamentul în desfășurare rămâne pe acest dispozitiv și revine doar când intri din nou în acest cont.',
  'conflict.title': 'Între timp, înregistrarea a fost modificată. Modificarea ta nu a fost salvată.',
  'conflict.current': 'Valoarea actuală',
  'conflict.mine': 'Modificarea ta',
  'conflict.reapply': 'Aplică din nou modificarea mea',
  'conflict.drop': 'Renunță la modificarea mea',
  'date.prevDay': 'Ziua anterioară',
  'date.nextDay': 'Ziua următoare',
  'date.prevMonth': 'Luna anterioară',
  'date.nextMonth': 'Luna următoare',
  // Proposed here (D-428, T-245): the installed-app update prompt; not yet in the FLOW 05 copy register.
  'update.ready': 'O versiune nouă este gata.',
  'update.reload': 'Reîncarcă',
  // Proposed here (D-450, T-245): this build is older than the minimum the server supports.
  'update.required.title': 'Actualizare necesară',
  'update.required.body':
    'Această versiune a aplicației nu mai este acceptată. Reîncarcă aplicația ca să folosești versiunea nouă.',
} as const satisfies Record<string, string>;

export const ro = {
  ...roBase,
  ...roFood,
  ...roStrength,
  ...roCoaching,
  ...roJournal,
  ...roDashboard,
  ...roTransfer,
  ...roSecurity,
  ...roIdentity,
  ...roLegal,
  ...roMobile,
  ...roWeekly,
  ...roImportUndo,
  ...roCoachingTags,
  ...roCoachingQuestionnaire,
  ...roOnboarding,
  ...roFoodReport,
  ...roCamera,
  ...roFoodMore,
  ...roScanFallback,
  ...roFoodCatalogIssue,
  ...roFoodCatalog,
  ...roFoodPersonal,
  ...roFoodServing,
  ...roFoodIdeas,
  ...roStrengthSchedule,
  ...roHistory,
} as const;
