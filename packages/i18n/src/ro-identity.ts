// Romanian keys of the health consent step and its account section (WP-065; SCR-057, SCR-002; ADR-028, D-487, D-494).
// Approved by the owner 2026-12-15 (OA-13 consent texts, D-502; text version `ro-2026-12-15b`; the withdrawal texts rewritten and approved 2026-12-23, `ro-2026-12-23`, Task 906; the trainer-access sentence added by owner decision 2026-12-24, `ro-2026-12-24`). The controller is the
// placeholder of D-491 until the firm's identity is set on release day (ADR-027, G-143).
export const roIdentity = {
  // Deleting planned meals and the grocery list after a withdrawal (ADR-049; owner text 2026-12-24).
  'account.deletePlans': 'Șterge planurile de masă',
  'account.deletePlans.title': 'Ștergi planurile de masă?',
  'account.deletePlans.body': 'Toate planurile de masă se șterg definitiv.',
  'account.deletePlans.done': 'Planurile de masă au fost șterse.',
  'account.deleteList': 'Șterge lista de cumpărături',
  'account.deleteList.title': 'Ștergi lista de cumpărături?',
  'account.deleteList.body': 'Lista se șterge definitiv.',
  'account.deleteList.done': 'Lista de cumpărături a fost ștearsă.',
  'account.deleteProfile': 'Șterge profilul corporal',
  'account.deleteProfile.title': 'Ștergi profilul corporal?',
  'account.deleteProfile.body': 'Sexul, vârsta, înălțimea, greutatea și activitatea se șterg definitiv.',
  'account.deleteProfile.done': 'Profilul corporal a fost șters.',
  'account.deleteRoutines': 'Șterge rutinele de antrenament',
  'account.deleteRoutines.title': 'Ștergi toate rutinele?',
  'account.deleteRoutines.body': 'Rutinele de antrenament se șterg definitiv.',
  'account.deleteRoutines.done': 'Rutinele au fost șterse.',
  'account.deleteMeasurements': 'Șterge măsurătorile și țintele de calorii',
  'account.deleteMeasurements.title': 'Ștergi măsurătorile și țintele de calorii?',
  'account.deleteMeasurements.body': 'Toate măsurătorile și țintele de calorii se șterg definitiv.',
  'account.deleteMeasurements.done': 'Măsurătorile și țintele de calorii au fost șterse.',
  'consent.title': 'Acord pentru datele de sănătate',
  'consent.intro':
    'Jurnalul tău de mâncare și de antrenamente poate conține date privind sănătatea: ce mănânci și bei, postul, greutatea ridicată, seriile și obiectivele tale.',
  'consent.purpose':
    'Folosim aceste date doar ca să îți ținem jurnalul și, dacă alegi, ca să îl arăți unui antrenor. Temeiul este acordul tău explicit (Regulamentul (UE) 2016/679, art. 9 alin. (2) lit. a).',
  'consent.retention': 'Datele rămân salvate până îți ștergi contul.',
  'consent.withdraw':
    'Poți retrage acordul oricând din Cont. După retragere nu mai poți adăuga sau vedea înregistrările; ele rămân salvate. Le poți exporta, îți poți șterge contul sau poți da din nou acordul. Antrenorul căruia i-ai dat acces poate vedea în continuare ce ai partajat din jurnal, cât timp nu retragi accesul.',
  // While the firm identity is the D-491 placeholder `{name}` is "REPS" and the line reads as approved; once the release
  // settings carry the firm's name (WP-083, OA-17) the line is `consent.controllerNamed`.
  'consent.controller': 'Operator: {name} (denumire provizorie). Datele firmei vor fi afișate înainte de lansare.',
  'consent.controllerNamed': 'Operator: {name}.',
  'consent.required':
    'Ai retras acordul pentru datele de sănătate. Dă din nou acordul din Cont ca să adaugi înregistrări.',
  'consent.agree': 'Sunt de acord',
  'consent.notNow': 'Nu acum',
  'consent.offline': 'Acordul se poate da doar cu conexiune.',
  'consent.stale': 'Textul acordului s-a schimbat. Reîncarcă aplicația ca să vezi textul nou.',
  'consent.giveAgain': 'Dă din nou acordul',
  'account.notifications': 'Notificări',
  // Task 406: the entry to friends and support groups on SCR-002.
  'account.social': 'Prieteni și grupuri',
  // Task 499: the entry to the trainer profile editor on SCR-002.
  'account.trainerProfile': 'Profil public de antrenor',
  'account.community': 'Comunitate',
  // Task 501: the entry to the trainer search on SCR-002.
  'account.trainerSearch': 'Caută antrenori',
  // Task 504: the entry to the inquiries on SCR-002.
  'account.inquiries': 'Cereri către antrenori',
  'account.body': 'Măsurători',
  'account.consent.title': 'Date de sănătate',
  'account.consent.given': 'Acord dat pe {date}.',
  'account.consent.withdrawn': 'Acord retras pe {date}.',
  'account.consent.none': 'Nu ai dat acordul.',
  'account.consent.loadFailed': 'Acordul nu s-a putut încărca. Încearcă din nou.',
  'account.consent.withdraw': 'Retrage acordul',
  'account.consent.withdrawTitle': 'Retragi acordul?',
  'account.consent.withdrawBody':
    'Nu vei mai putea adăuga sau vedea înregistrări în jurnal. Ele rămân salvate: le poți exporta, îți poți șterge contul sau poți da din nou acordul ca să le vezi. Antrenorul căruia i-ai dat acces poate vedea în continuare ce ai partajat din jurnal, cât timp nu retragi accesul.',
  'account.consent.withdrawn.toast': 'Acordul a fost retras.',
  // Appearance (Task 694, ADR-031): per device, for everyone.
  'account.appearance.title': 'Aspect',
  'appearance.design': 'Temă',
  'appearance.design.reps': 'Reps',
  'appearance.design.quiet-luxury': 'Quiet Luxury',
  'appearance.design.liquid-glass': 'Liquid Glass',
  'appearance.design.dark-titanium': 'Dark Titanium',
  'appearance.mode': 'Mod',
  'appearance.mode.system': 'Sistem',
  'appearance.mode.light': 'Luminos',
  'appearance.mode.dark': 'Întunecat',
  'appearance.surface': 'Suprafață',
  'appearance.surface.outline': 'Contur',
  'appearance.surface.glass': 'Sticlă',
  'appearance.surface.solid': 'Solidă',
  'appearance.note': 'Alegerea rămâne pe acest dispozitiv.',
  'appearance.glassOff': 'Suprafața de sticlă este oprită de administrator.',
  // Accent colour (Task 228, F-124): the copy of the UI-173 drawing (SCR-097).
  'account.theme.accent': 'Culoare de accent',
  'account.theme.accent.brand': 'Verde',
  'account.theme.accent.accent': 'Roșu',
  'account.theme.accent.fresh': 'Turcoaz',
  // Under a catalogue theme the three colours are not green, red and turquoise.
  'account.theme.accent.numbered': 'Accent {n}',
  // Admin dashboard (Task 694, ADR-031): defaults and a limit for every device.
  'account.admin': 'Administrare',
  'account.design': 'Generator de design (previzualizare)',
  'admin.title': 'Administrare',
  'admin.intro': 'Valorile de mai jos se aplică dispozitivelor care nu și-au ales singure aspectul.',
  'admin.defaultMode': 'Mod implicit',
  'admin.defaultSurface': 'Suprafață implicită',
  'admin.glassAllowed': 'Suprafața de sticlă este permisă',
  'admin.yes': 'Da',
  'admin.no': 'Nu',
  'admin.saved': 'Salvat.',
  'admin.stale': 'Setarea s-a schimbat între timp. Am încărcat valoarea curentă.',
  'admin.denied': 'Nu ai acces la această acțiune.',
} as const satisfies Record<string, string>;
