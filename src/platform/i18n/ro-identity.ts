// Romanian keys of the health consent step and its account section (WP-065; SCR-057, SCR-002; ADR-028, D-487, D-494).
// Proposed here: drafted for the owner's approval of the consent texts (OA-13); not yet in the FLOW 05 copy register.
// The controller's legal name is not decided yet (D-487, G-143): `consent.controller` says so until it is.
export const roIdentity = {
  'consent.title': 'Acord pentru datele de sănătate',
  'consent.intro':
    'Jurnalul tău de mâncare și de antrenamente poate conține date privind sănătatea: ce mănânci și bei, postul, greutatea ridicată, seriile și obiectivele tale.',
  'consent.purpose':
    'Folosim aceste date doar ca să îți ținem jurnalul și, dacă alegi, ca să îl arăți unui antrenor. Temeiul este acordul tău explicit (Regulamentul (UE) 2016/679, art. 9 alin. (2) lit. a).',
  'consent.retention': 'Datele rămân salvate până îți ștergi contul.',
  'consent.withdraw':
    'Poți retrage acordul oricând din Cont. După retragere nu mai poți adăuga înregistrări; cele existente rămân și le poți șterge.',
  'consent.controller': 'Operator: Ritm. Denumirea legală a operatorului va fi completată înainte de pilot.',
  'consent.agree': 'Sunt de acord',
  'consent.notNow': 'Nu acum',
  'consent.offline': 'Acordul se poate da doar cu conexiune.',
  'consent.stale': 'Textul acordului s-a schimbat. Reîncarcă aplicația ca să vezi textul nou.',
  'consent.withdrawnBanner':
    'Ai retras acordul pentru datele de sănătate. Poți vedea și șterge înregistrările, dar nu poți adăuga altele.',
  'consent.giveAgain': 'Dă din nou acordul',
  'account.consent.title': 'Date de sănătate',
  'account.consent.given': 'Acord dat pe {date}.',
  'account.consent.withdrawn': 'Acord retras pe {date}.',
  'account.consent.none': 'Nu ai dat acordul.',
  'account.consent.withdraw': 'Retrage acordul',
  'account.consent.withdrawTitle': 'Retragi acordul?',
  'account.consent.withdrawBody':
    'Nu vei mai putea adăuga înregistrări în jurnal. Cele existente rămân până le ștergi sau îți ștergi contul.',
  'account.consent.withdrawn.toast': 'Acordul a fost retras.',
} as const satisfies Record<string, string>;
