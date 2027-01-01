// Romanian keys of the weekly tag and the tag filter on the trainer's client list (Task 342, PF-131). Kept in its own
// table so domain work does not collide; merged into `ro`. All texts are proposed here, for the copy review.
export const roCoachingTags = {
  'coaching.tags.heading': 'Etichetă pe săptămână',
  'coaching.tags.week': 'Săptămâna {from} – {to}',
  'coaching.tags.previous': 'Săptămâna anterioară',
  'coaching.tags.next': 'Săptămâna următoare',
  'coaching.tags.filter': 'Filtrează după etichetă',
  'coaching.tags.all': 'Toți clienții',
  'coaching.tags.edit': 'Etichetă',
  'coaching.tags.field': 'Etichetă pentru {client}',
  'coaching.tags.save': 'Salvează eticheta',
  'coaching.tags.clear': 'Șterge eticheta',
  'coaching.tags.none': 'Fără etichetă',
  'coaching.tags.current': 'Etichetă: {tag}',
  'coaching.tags.emptyFilter': 'Niciun client nu are această etichetă în săptămâna aleasă.',
  'coaching.tags.empty': 'Scrie o etichetă.',
  'coaching.tags.denied': 'Nu poți eticheta acest client acum.',
  'coaching.tags.failed': 'Eticheta nu s-a putut salva. Încearcă din nou.',
  'coaching.tags.loadFailed': 'Etichetele nu s-au putut încărca.',
} as const satisfies Record<string, string>;
