// Text of the Start page (how the plan begins to be executed), Romanian and English with the same keys. The steps
// restate docs/research/ritm-execution-traceability.md "Running the plan" and its "first three next steps"; numbers
// on the page come from the data, not from this table.
export const startCopy = {
  ro: {
    title: 'De unde începe execuția',
    lead: 'Cinci pași, în ordine. Pe fiecare îl vezi cu starea lui reală din date. Nimic de aici nu pornește singur: fiecare pas începe doar după cuvintele tale, cu data.',
    source: 'Sursa: documentul de trasabilitate, secțiunea „Running the plan”.',
    status: 'Stare',
    open: 'Deschide',
    s1Title: '1 · Decizi tu ce trebuie hotărât înainte de orice construcție',
    s1Text:
      'Scopul (care propuneri intră), regula ADR (un tabel nou cere o decizie proprie sau poate cita una?) și legăturile între domenii. Primele șase decizii din coadă acoperă 143, 121 și 48 de propuneri.',
    s1Status: '{n} din {d} înregistrate în acest browser',
    s2Title: '2 · O sarcină devine pachet de lucru',
    s2Text:
      'O sarcină (PT) nu este încă un pachet (WP). Fiecare sarcină aprobată primește o legătură aprobată cu un pachet, apoi un pull request, o ramură, aceeași verificare. Corespondența PT→WP o aprobi tu.',
    s2Status: '{n} din {d} sarcini au o corespondență aprobată de proprietar',
    s3Title: '3 · Primele patru sarcini, fără nicio decizie deschisă',
    s3Text:
      'Patru sarcini mici nu numesc nicio decizie și servesc funcții deja aprobate. Se fac în ordine, în mod normal, câte un pull request; PT-048 înaintea lui PT-047, fiindcă ating același fișier.',
    s3None: 'Nicio sarcină nu mai este fără decizie deschisă în datele curente.',
    s4Title: '4 · Agentul pregătește fișele pentru primele decizii ADR',
    s4Text:
      'Doar fișe de întrebări, nu fișiere ADR: PA-005 apoi PA-001 și PA-008. ADR-ul propriu-zis se scrie odată cu primul pachet care îl cere (PT-001). Tu alegi.',
    s4Status: '{n} propuneri așteaptă',
    s5Title: '5 · Apoi prima etapă, în ordine',
    s5Text:
      'Propunerile din stratul 0, apoi stratul 1. Mod normal, nu auto: majoritatea sarcinilor ating o condiție de oprire (ADR, element al proprietarului, fapt necunoscut, în afara scopului) și auto s-ar opri.',
    s5Status: '{e} propuneri, {t} sarcini, efort {f}',
    ruleTitle: 'Regulile execuției',
    r1: 'O sarcină = un pachet = o ramură = un pull request; squash merge; verify verde pe ultimul commit.',
    r2: 'Fiecare pachet are autoreview; ce atinge supabase/ sau src/platform/backend primește și un al doilea review separat.',
    r3: 'Un ADR cere aprobarea ta sau a unui revizor uman; până atunci rămâne propus.',
    r4: 'Dacă o verificare pică din cauza unui factor din afara pachetului, agentul raportează și se oprește; nu slăbește verificarea.',
    r5: 'Execuția reală se vede în Progres verificat: o sarcină e finalizată doar când pachetul ei are dovadă verificabilă.',
    progressLink: 'Progres verificat',
    verified: 'finalizate verificat',
    package: 'Pachet',
    approved: 'corespondență aprobată',
    notApproved: 'corespondență neaprobată',
    startableNote: 'Fără decizie deschisă',
    locked: 'după pasul 1',
  },
  en: {
    title: 'Where execution starts',
    lead: 'Five steps, in order. Each shows its real state from the data. Nothing here starts by itself: every step begins only after your words, with the date.',
    source: 'Source: the traceability document, section "Running the plan".',
    status: 'Status',
    open: 'Open',
    s1Title: '1 · You decide what must be settled before any build',
    s1Text:
      'The scope (which proposals enter), the ADR rule (does a new table need its own decision or may it cite one?) and domain edges. The first six decisions in the queue cover 143, 121 and 48 proposals.',
    s1Status: '{n} of {d} recorded in this browser',
    s2Title: '2 · A task becomes a work package',
    s2Text:
      'A task (PT) is not yet a package (WP). Each approved task gets an approved link to a package, then a branch, a pull request and the same checks. You approve the PT→WP mapping.',
    s2Status: '{n} of {d} tasks have an owner-approved mapping',
    s3Title: '3 · The first four tasks, with no open decision',
    s3Text:
      'Four small tasks name no decision and serve features that are already approved. They run in order, in normal mode, one pull request each; PT-048 before PT-047, because they touch the same file.',
    s3None: 'No task is left without an open decision in the current data.',
    s4Title: '4 · The agent prepares the sheets for the first ADR decisions',
    s4Text:
      'Question sheets only, not ADR files: PA-005, then PA-001 and PA-008. The ADR itself is written with the first package that needs it (PT-001). You choose.',
    s4Status: '{n} proposals waiting',
    s5Title: '5 · Then the first milestone, in order',
    s5Text:
      'Layer 0 proposals, then layer 1. Normal mode, not auto: most tasks hit a stop condition (ADR, owner item, unknown fact, outside scope) and auto would stop.',
    s5Status: '{e} proposals, {t} tasks, effort {f}',
    ruleTitle: 'Rules of execution',
    r1: 'One task = one package = one branch = one pull request; squash merge; verify green on the head.',
    r2: 'Every package gets a self-review; anything touching supabase/ or src/platform/backend also gets a separate second review.',
    r3: 'An ADR needs your approval or a human reviewer’s; until then it stays proposed.',
    r4: 'If a check fails for a cause outside the package, the agent reports and stops; it never weakens the check.',
    r5: 'Real execution shows in Verified progress: a task counts as done only when its package has verifiable evidence.',
    progressLink: 'Verified progress',
    verified: 'verified done',
    package: 'Package',
    approved: 'mapping approved',
    notApproved: 'mapping not approved',
    startableNote: 'No open decision',
    locked: 'after step 1',
  },
} as const;

export type StartKey = keyof (typeof startCopy)['ro'];
