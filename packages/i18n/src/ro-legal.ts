// Romanian keys of the privacy notice (SCR-058) and the About screen (SCR-059); WP-083, LEG-01, LEG-04, LEG-11,
// ADR-027. Kept in its own table so parallel work does not collide; merged into `ro`. Every text is a DRAFT the owner
// approves before release (OA-13) and states only decided facts (D-487, D-488, ADR-005, ADR-018, ADR-008, BR-044,
// LEG-15). The firm's name, CUI, Reg. Com. number and contact are release values (ADR-027), never text here; only the
// labels and the "not set yet" lines are keys.
export const roLegal = {
  // Links: on SCR-001 (before an account exists, LEG-04) and in SCR-002.
  'legal.privacyLink': 'Informare privind confidențialitatea',
  'legal.aboutLink': 'Despre Reps',

  // SCR-058 privacy notice.
  'legal.privacy.title': 'Informare privind confidențialitatea',
  'legal.contents': 'Cuprins',
  'legal.privacy.intro':
    'Aici afli cine răspunde de datele tale, ce date prelucrează Reps și de ce, cine le primește, cât timp le păstrăm și ce drepturi ai.',
  'legal.controller.title': 'Cine răspunde de datele tale',
  'legal.controller.body': 'Operatorul datelor tale este firma de mai jos.',
  'legal.data.title': 'Ce date prelucrăm și de ce',
  'legal.data.account':
    'Contul: adresa ta de e-mail și, dacă îl alegi, numele afișat. Le folosim ca să intri în cont și ca antrenorul cu care te conectezi să vadă cine ești.',
  'legal.data.journal':
    'Jurnalul: mesele, apa, posturile, obiectivele și antrenamentele pe care le înregistrezi. Le păstrăm ca să îți poți ține jurnalul.',
  'legal.data.sharing':
    'Partajarea cu un antrenor: doar dacă accepți invitația lui și doar categoriile pe care le alegi. Poți opri partajarea oricând, din Conexiuni.',
  // Approved by the owner on 2026-12-30: the cycle tracking line (LEG-04, F-140, ADR-058). The rest of LEG-04 stays open.
  'legal.data.body':
    'Profilul corporal din asistentul de configurare: sex, vârstă, înălțime, greutate, activitate și dacă ai răspuns „Da” la întrebarea de sănătate (fără motiv).',
  'legal.data.cycle':
    'Ciclul menstrual: doar dacă îți dai separat acordul explicit, păstrăm începutul și sfârșitul menstruației, fluxul, simptomele și nota ta și calculăm din ele o estimare a următoarei menstruații, ca să îți poți urmări ciclul. Un antrenor vede doar părțile pe care alegi să i le arăți și le poate doar citi. Poți retrage separat acest acord: datele se ascund, partajarea se oprește, iar tu le poți șterge definitiv. Datele intră în exportul jurnalului și se șterg odată cu contul.',
  'legal.data.camera':
    'Camera: o folosim ca să citim codul de bare al unui produs. Imaginea de la scanare nu o salvăm și nu o trimitem; trimitem doar codul, ca să căutăm produsul.',
  'legal.data.report':
    'Raportul despre un produs: dacă alegi să îl trimiți, păstrăm descrierea și fotografiile alese. Fotografiile sunt rescrise pe dispozitiv înainte de trimitere, fără date de localizare.',
  'legal.data.pilot':
    'Măsurarea pilotului: înregistrăm ce acțiune a avut loc și când, cu identificatori, fără conținutul jurnalului.',
  'legal.data.email': 'E-mailuri: îți trimitem codurile de intrare în cont.',
  'legal.basis.title': 'Temeiul prelucrării',
  'legal.basis.body':
    'Datele din jurnal le prelucrăm pe baza consimțământului tău explicit, conform art. 9 alin. (2) lit. a) din Regulamentul (UE) 2016/679 (RGPD), pe care îl dai înainte de prima înregistrare. Îți poți retrage consimțământul oricând, din Cont. După retragere nu mai poți adăuga înregistrări noi, iar datele existente rămân până la ștergerea contului.',
  'legal.recipients.title': 'Cine primește datele',
  'legal.recipients.backend':
    'Supabase: baza de date și autentificarea. Datele sunt stocate într-o regiune din Uniunea Europeană.',
  'legal.recipients.host':
    'GitHub Pages: găzduiește fișierele aplicației și primește adresa IP a dispozitivului tău când aplicația se încarcă. Nu primește datele din jurnal.',
  'legal.recipients.scanner':
    'Google (ML Kit): în aplicația pentru Android, cititorul de coduri de bare îi trimite date de diagnostic și de utilizare: date despre dispozitiv și aplicație, un identificator al instalării, măsurători de performanță și coduri de eroare.',
  'legal.recipients.email': 'Furnizorul de e-mail pentru codurile de intrare în cont: în curs de alegere.',
  'legal.recipients.trainer': 'Antrenorul tău: doar categoriile pe care alegi să le partajezi.',
  'legal.retention.title': 'Cât timp păstrăm datele',
  'legal.retention.body':
    'Păstrăm datele personale până la ștergerea contului. Copiile de siguranță pot păstra datele și după ștergere, până când sunt înlocuite. Înregistrările de măsurare a pilotului, care conțin doar identificatori și ore, rămân și după ștergerea contului.',
  'legal.rights.title': 'Drepturile tale',
  'legal.rights.body':
    'Ai dreptul de acces la date și la o copie a lor, la rectificare, la ștergere, la restricționarea prelucrării, la portabilitate, la opoziție și dreptul de a-ți retrage consimțământul. Înregistrările din jurnal le poți corecta oricând în aplicație.',
  'legal.rights.how':
    'Pentru o copie a datelor, ștergerea contului sau orice altă cerere, scrie operatorului la adresa de contact de mai sus.',
  'legal.rights.complaint':
    'Poți depune o plângere la Autoritatea Națională de Supraveghere a Prelucrării Datelor cu Caracter Personal (ANSPDCP).',

  // The controller's identity (both screens): labels only; the values come from release configuration (ADR-027).
  'legal.name': 'Denumire',
  'legal.cui': 'Cod unic de înregistrare (CUI)',
  'legal.regCom': 'Nr. de ordine în Registrul Comerțului',
  'legal.contact': 'Contact',
  'legal.regComPending': 'în curs de înregistrare',
  'legal.contactPending': 'Adresa de contact va fi publicată aici înainte de lansare.',
  'legal.placeholder': '{value} (provizoriu)',

  // SCR-059 About.
  'legal.about.title': 'Despre Reps',
  'legal.about.app': 'Aplicația',
  'legal.about.appName': 'Reps',
  'legal.about.build': 'Versiunea',
  'legal.about.buildValue': '{build} ({sha})',
  'legal.about.controller': 'Operatorul datelor',
  'legal.about.sources': 'Surse de date',
  'legal.about.sourcesFood':
    'Alimente: Open Food Facts (licența ODbL), USDA FoodData Central și valori calculate de Reps.',
  'legal.about.sourcesExercises':
    'Exerciții: Open Exercise Atlas, free-exercise-db și „Exercise data by MoveKit (movekit.com), CC BY 4.0”.',
} as const satisfies Record<string, string>;

/** The data and recipient lines of the privacy notice (SCR-058), in order: one list for the web and the phone app. */
export const PRIVACY_DATA_KEYS = [
  'legal.data.account',
  'legal.data.journal',
  'legal.data.sharing',
  'legal.data.body',
  'legal.data.cycle',
  'legal.data.camera',
  'legal.data.report',
  'legal.data.pilot',
  'legal.data.email',
] as const satisfies ReadonlyArray<keyof typeof roLegal>;
export const PRIVACY_RECIPIENT_KEYS = [
  'legal.recipients.backend',
  'legal.recipients.host',
  'legal.recipients.scanner',
  'legal.recipients.email',
  'legal.recipients.trainer',
] as const satisfies ReadonlyArray<keyof typeof roLegal>;
