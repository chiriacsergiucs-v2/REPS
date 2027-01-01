// Romanian keys of the strength screens (FLOW 12; WP-040..WP-048, WP-061). Kept in its own table so domain work does
// not collide; merged into `ro`. Texts are the FLOW 05 copy register (docs/flow-05/screens.md › Copy register; all
// "proposed copy" except `active.saveSet` and `set.summary` [B:873]). The generic `action.*` and `form.*` register keys
// are defined once in ro-food.ts (same register text). A key marked "proposed here" is not in the register and is
// listed in the FLOW 12 report for the copy review.
export const roStrength = {
  'journal.startWorkout': 'Începe antrenamentul',
  'journal.resumeWorkout': 'Continuă antrenamentul',

  'workouts.title': 'Antrenamente',
  'workouts.calendar': 'Calendar',
  'workouts.draftUnreadable': 'Antrenamentul nu a putut fi restaurat. Închide și redeschide aplicația.',
  'workouts.empty': 'Niciun antrenament încheiat încă.',
  'workouts.history': 'Istoric',
  'workouts.loadMore': 'Arată mai multe',
  'workouts.sets': '{n} set | {n} seturi | {n} de seturi',
  'workouts.unconfirmedCard': 'Antrenament neconfirmat',
  'workouts.unconfirmedStartBlocked': 'Poți începe alt antrenament după ce acesta este confirmat.',
  /** proposed here: the export link on SCR-020 (navigation.md lists RT-31 under the account). */
  'workouts.export': 'Exportă antrenamentele (CSV)',
  /** proposed here (G-109, G-115): the name of the SCR-020 navigation landmark with the calendar and export links. */
  'workouts.links': 'Alte pagini de antrenamente',

  'active.title': 'Antrenament în desfășurare',
  'active.elapsed': 'Durată {time}',
  'active.position': 'Exercițiul {n} din {total}',
  'active.others': 'Celelalte exerciții ({n})',
  /** proposed here: the routine, plan and set-table texts of the Watercolor strength screens. */
  'workouts.startRoutine': 'Începe „{name}”',
  'workouts.todaySession': 'Antrenamentul de azi',
  'workouts.sessionProgress': 'Progres sesiune',
  'workouts.inProgress': 'În desfășurare',
  'workouts.minutes': '{n} min',
  'workouts.exercises': '{n} exercițiu | {n} exerciții | {n} de exerciții',
  'active.planProgress': '{done} din {total}',
  'active.table.set': 'Seria',
  'active.table.previous': 'Anterior',
  'active.table.previousValue': 'Anterior: {value}',
  'active.table.load': 'Greutate',
  'active.table.loadValue': '{load} {unit}',
  'active.table.loadReps': '{load} × {reps}',
  'active.table.holdValue': '{reps} s',
  'active.table.none': '—',
  'active.table.reps': 'Rep.',
  'active.table.state': 'Stare',
  'active.state.saved': 'Salvată',
  'active.state.current': 'În lucru',
  'active.state.planned': 'Planificată',
  'active.plannedSet': 'Seria {n}: {reps} repetări planificate',
  'active.plannedHold': 'Seria {n}: {reps} secunde planificate',
  'set.load.less': 'Greutate mai mică',
  'set.load.more': 'Greutate mai mare',
  'set.reps.less': 'Mai puține repetări',
  'set.reps.more': 'Mai multe repetări',
  'timer.less': '−15 s',
  'timer.more': '+15 s',
  'active.addExercise': 'Adaugă exercițiu',
  'active.alreadySaved': 'Antrenamentul era deja salvat.',
  'active.date': 'Data antrenamentului',
  'active.deleteSet': 'Șterge setul',
  'active.discard': 'Renunță la antrenament',
  'active.discardConfirm': 'Renunți la acest antrenament? Seturile salvate pe acest dispozitiv se vor pierde.',
  'active.editSet': 'Editează setul',
  'active.finish': 'Încheie antrenamentul',
  'active.finished': 'Antrenament salvat',
  'active.finishNeedsSet': 'Salvează cel puțin un set ca să poți încheia. Poți renunța la antrenament.',
  'active.loadNotNegative': 'Greutatea nu poate fi negativă.',
  'active.offlineFinish':
    'Fără conexiune — nu s-a trimis nimic. Antrenamentul rămâne pe acest dispozitiv; încearcă din nou când ai conexiune.',
  /** Task 246: the tag of a finish refused for lack of a connection (D-317). */
  'active.stateOffline': 'Fără conexiune',
  /** Task 246: the tag of a finish the server refused; the draft is kept and editable. */
  'active.stateDraftKept': 'Antrenament păstrat pe dispozitiv',
  'active.plates': 'Calculator discuri',
  'active.prefillFrom': 'din {date}',
  'active.rejected': 'Antrenamentul nu a fost acceptat. Verifică seturile și încearcă din nou.',
  'active.repsInteger': 'Repetările trebuie să fie un număr întreg.',
  'active.repsMin': 'Repetările trebuie să fie cel puțin 1.',
  'active.resumed': 'Antrenament reluat',
  'active.saveSet': 'Salvează setul',
  'active.setDeleted': 'Set șters',
  'active.setSavedAnnounce': 'Set {n} salvat: {summary}',
  'active.storageFailed': 'Setul nu a putut fi salvat pe acest dispozitiv. Încearcă din nou.',
  /** proposed here: the draft could not be removed. */
  'active.discardFailed': 'Nu am putut renunța la antrenament pe acest dispozitiv. Încearcă din nou.',
  /** proposed here: the draft could not be read, so nothing was changed. */
  'active.readFailed': 'Antrenamentul nu a putut fi citit de pe acest dispozitiv. Încearcă din nou.',
  /** proposed here: the finish could not read or keep the draft. */
  'active.finishFailed': 'Antrenamentul nu a putut fi încheiat pe acest dispozitiv. Încearcă din nou.',
  'active.unconfirmed': 'Antrenamentul nu este confirmat încă. Este păstrat pe acest dispozitiv.',
  'active.unconfirmedNoDiscard':
    'Nu poți folosi „Renunță la antrenament” până nu primești răspunsul: deschide antrenamentul și apasă „Încearcă din nou”.',
  'active.unconfirmedReadOnly':
    'Antrenamentul a fost trimis, dar confirmarea nu a sosit. Seturile nu se mai pot modifica până la răspuns.',
  /** proposed here: open the set form for an exercise already in the workout. */
  'active.addSet': 'Adaugă un set',
  /** proposed here: the unit choice is required (BR-015, no default unit). */
  'active.unitRequired': 'Alege unitatea.',
  /** proposed here: an unreachable draft store at start (C-ST-04 storage_unavailable). */
  'active.storageUnavailable': 'Antrenamentul nu poate fi păstrat pe acest dispozitiv.',
  /** proposed here (G-109, G-115): the SCR-021 set form region, distinct from the exercise block of the same name. */
  'active.setForm': 'Set nou: {exercise}',

  'set.load': 'Greutate',
  'set.reps': 'Repetări',
  'set.summary': '{load} {unit} × {reps}',
  'set.unit': 'Unitate',

  'session.title': 'Antrenament din {date}',
  'session.comments': 'Comentariile tale',
  'session.delete': 'Șterge antrenamentul',
  'session.deleteConfirm': 'Ștergi antrenamentul? Notițele și comentariile lui dispar odată cu el.',
  'session.deleted': 'Antrenament șters',
  'session.setDeleteConfirm': 'Ștergi setul {set}?',
  'session.goToWorkouts': 'Mergi la antrenamente',
  'session.lastSet': 'Ca să ștergi ultimul set, șterge antrenamentul.',
  'session.missing': 'Antrenamentul nu mai există.',
  'session.noNotes': 'Nicio notiță.',
  'session.notes': 'Notițele antrenorului',

  'calendar.title': 'Calendar',
  'calendar.dayCount': '{date}: {n} antrenament | {date}: {n} antrenamente | {date}: {n} de antrenamente',
  'calendar.loadFailed': 'Luna nu s-a putut încărca. Încearcă din nou.',
  /** proposed here: the chosen day's sessions could not be read. */
  'calendar.dayFailed': 'Antrenamentele din această zi nu s-au putut încărca.',
  'calendar.emptyMonth': 'Niciun antrenament înregistrat în această lună.',
  'calendar.noLogged': 'Niciun antrenament înregistrat în această zi',
  'calendar.offlineNotLoaded': 'Luna aceasta nu a fost încărcată înainte. Revino când ai conexiune.',

  'picker.title': 'Alege exercițiul',
  'picker.create': 'Creează „{name}”',
  'picker.empty': 'Încă nu ai exerciții. Scrie un nume ca să creezi primul.',
  'picker.exists': 'Există deja: {name}',
  'picker.noMatch': 'Niciun exercițiu cu acest nume.',
  'picker.offlineCreate': 'Fără conexiune — un exercițiu nou se poate crea doar online.',
  'picker.search': 'Caută sau scrie un nume',

  'plates.title': 'Discuri pe fiecare parte',
  'plates.addPair': 'Adaugă o pereche',
  'plates.bar': 'Greutatea barei',
  'plates.barOnly': 'Doar bara și închizătorii',
  'plates.barRequired': 'Introdu greutatea barei.',
  'plates.belowBar': 'Greutatea dorită este sub greutatea barei și a închizătorilor.',
  'plates.calculate': 'Confirmă și calculează',
  'plates.collarMass': 'Greutatea unui închizător',
  'plates.collars': 'Închizători',
  /** proposed here: the collars question has no default. */
  'plates.collarsRequired': 'Alege dacă numeri închizătorii.',
  'plates.collarsNo': 'Nu le număr',
  'plates.collarsYes': 'Le număr',
  'plates.infeasible': 'Nu se poate forma',
  'plates.inventoryNotSaved': 'Rezultatul este corect, dar echipamentul nu a fost salvat pentru data viitoare.',
  'plates.mixedUnits': 'Folosește o singură unitate pentru bară, închizători și discuri.',
  'plates.nearest': 'Cele mai apropiate: {below} sau {above}',
  'plates.nearestAbove': 'Cea mai apropiată: {above}',
  'plates.nearestBelow': 'Cea mai apropiată: {below}',
  'plates.noPairs': 'Adaugă perechile de discuri pe care le ai.',
  'plates.notWritten': 'Rezultatul nu modifică setul. Salvează setul separat.',
  'plates.pairCount': 'Perechi',
  'plates.pairMass': 'Disc',
  'plates.pairs': 'Perechi de discuri disponibile',
  'plates.removePair': 'Elimină perechea',
  'plates.result': '{plates} pe fiecare parte',
  'plates.target': 'Greutatea dorită',

  'timer.title': 'Cronometru de pauză · {exercise}',
  'timer.done': 'Pauza s-a încheiat',
  'timer.duration': 'Durata pauzei',
  'timer.durationInvalid': 'Durata trebuie să fie mai mare decât 0 secunde.',
  'timer.enable': 'Pornește cronometrul după fiecare set nou',
  'timer.minutes': 'Minute',
  'timer.running': 'Pauză {time}',
  'timer.seconds': 'Secunde',
  'timer.stop': 'Oprește',

  'reminder.title': 'Memento personal · {exercise}',
  'reminder.cue': 'Memento: {text}',
  'reminder.private': 'Doar tu vezi asta.',
  'reminder.remove': 'Șterge mementoul',
  'reminder.removed': 'Memento șters',
  'reminder.text': 'Ce vrei să-ți amintești',

  'rename.title': 'Redenumește exercițiul',
  'rename.duplicate': 'Ai deja un exercițiu cu acest nume.',
  'rename.history': 'Istoricul rămâne la acest exercițiu.',
  'rename.label': 'Nume nou',

  'resume.title': 'Ai un antrenament în desfășurare',
  'resume.body': 'Continuă-l sau renunță la el înainte de a începe altul.',

  'exercise.reminder': 'Memento personal',
  'exercise.rename': 'Redenumește',
  'exercise.restTimer': 'Cronometru de pauză',
  /** proposed here: the visible rest-timer control of an exercise, and the mark of an exercise already in the workout. */
  'exercise.pause': 'Pauză',
  'exercise.inWorkout': 'În antrenament',
  /** proposed here: an empty exercise name (F-007 E1). */
  'exercise.nameRequired': 'Scrie un nume.',
  /** proposed here: the per-exercise menu button label. */
  'exercise.menu': 'Opțiuni pentru {exercise}',

  'export.title': 'Exportă datele',
  'export.workouts.title': 'Antrenamente',
  'export.download': 'Descarcă fișierul',
  'export.leaves': 'După descărcare, fișierul nu mai este protejat de controalele de acces din Reps.',
  'export.needsOnline': 'Exportul are nevoie de conexiune.',
  'export.none': 'Niciun antrenament de exportat',
  'export.preparing': 'Se pregătește fișierul…',
  'export.downloaded': 'Fișierul a fost descărcat.',
  'export.scope':
    'Fișierul conține doar antrenamentele tale de forță încheiate: identificatorul antrenamentului, data, exercițiul, ordinea setului, greutatea, unitatea și repetările. Nu conține notițe, comentarii sau jurnalul de mâncare.',
  /** proposed here: CSV column headers (C-TR-07 field order; the file format is provisional, OPEN-312). */
  'export.col.sessionId': 'id_antrenament',
  'export.col.workoutDate': 'data',
  'export.col.exercise': 'exercitiu',
  'export.col.setOrder': 'ordine_set',
  'export.col.load': 'greutate',
  'export.col.unit': 'unitate',
  'export.col.reps': 'repetari',
  // SCR-060 Exercise history (WP-099; F-055). Records and the graph (F-096, F-097) add their keys in WP-100 and WP-101.
  'exerciseHistory.title': 'Istoric exercițiu',
  'exerciseHistory.sets': 'Seturi',
  // F-096 Personal records (WP-100).
  'exerciseHistory.records': 'Recorduri',
  'exerciseHistory.heaviest': 'Cea mai mare greutate',
  'exerciseHistory.bestVolume': 'Cel mai bun volum într-un antrenament',
  'exerciseHistory.bestEstimate': 'Cea mai bună estimare a unei repetări maxime',
  'exerciseHistory.volume': '{value} kg·repetări',
  'exerciseHistory.recordAt': '{value} · {date}',
  'exerciseHistory.newRecord': 'Record nou',
  // F-097 Exercise progress graph (WP-101).
  'exerciseHistory.progress': 'Progres',
  'exerciseHistory.progressAxis': 'Greutate ({unit})',
  'exerciseHistory.progressDate': 'Data',
  'exerciseHistory.progressLoad': 'Greutate',
  'exerciseHistory.estimate': 'Estimare modelată ({model} {version})',
  /** proposed here: the estimate beside a set (its model is named once below the list) and the graph's table. */
  'exerciseHistory.estimateShort': '1RM ≈',
  'exerciseHistory.progressTable': 'Tabel cu valorile',
  /** proposed here: the heaviest set of a session in the history row. */
  'workouts.topLoad': 'max. {load}',
  'exerciseHistory.empty': 'Niciun set înregistrat pentru acest exercițiu',
  /** proposed here: a failed export read. */
  'export.failed': 'Exportul nu a reușit. Încearcă din nou.',

  /** proposed here (Task 237, F-046): superset grouping of exercises in a workout. */
  'strength.superset.label': 'Superset',
  'strength.superset.with': 'Superset cu {exercises}',
  'strength.superset.groupWith': 'Grupează cu {exercise}',
  'strength.superset.ungroup': 'Scoate din superset',
  'strength.superset.groupTitle': 'Superset: {exercises}',
  'strength.superset.set': '{exercise} · {summary}',
  /** proposed here (Task 240, F-049): the warm-up mark on a set. */
  'strength.warmup.label': 'Încălzire',
  'strength.warmup.toggle': 'Încălzire, setul {n}',
} as const satisfies Record<string, string>;
