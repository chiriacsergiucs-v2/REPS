// Romanian text of the additional client-home widgets (F-098, Task 763; proposed here, for the copy review). Kept out of the
// merged `ro` table and loaded with the widgets' own chunk, so the start bundle stays within its budget (QG-18, D-481).
// Typed keys as `t()` (QG-07).
export const roWidgets = {
  'dashboard.conflict': 'Aranjamentul a fost schimbat pe alt dispozitiv. Am încărcat varianta salvată.',
  'dashboard.tooMany': 'Poți avea cel mult 24 de widgeturi.',
  'dashboard.dropped': 'Am scos widgeturi care nu mai sunt disponibile: {widgets}.',
  'dashboard.droppedOne': 'Am scos un widget care nu mai e disponibil: {widgets}.',
  'trainerHome.pinnedGone': 'Am scos un widget: un client nu mai partajează aceste date.',
  'trainerWidgets.pending.title': 'Invitații în așteptare',
  'trainerWidgets.pending.none': 'Nicio invitație în așteptare.',
  'trainerWidgets.tags.title': 'Etichete săptămânale',
  'trainerWidgets.tags.empty': 'Nu ai încă clienți conectați.',
  'trainerWidgets.pinned.title': 'Client fixat',
  'trainerWidgets.pinned.open': 'Deschide: {client}',
  'trainerWidgets.session.title': 'Ultima sesiune a clientului',
  'trainerWidgets.session.none': 'Clientul nu are încă sesiuni.',
  'trainerWidgets.food.title': 'Mâncarea clientului azi',
  'trainerWidgets.food.none': 'Clientul nu a înregistrat nimic azi.',
  'trainerWidgets.food.open': 'Deschide ziua',
  'trainerWidgets.food.unnamed': 'Intrare fără nume',
  'trainerWidgets.prep.title': 'Nota de pregătire a clientului',
  'trainerWidgets.prep.none': 'Nu ai o notă de pregătire pentru acest client.',
  'trainerWidgets.goal.title': 'Obiectivul curent al clientului',
  'trainerWidgets.goal.none': 'Clientul nu are un obiectiv setat.',
  'trainerWidgets.goal.energy': 'Energie: {value} {unit}',
  'trainerWidgets.choose.title': 'Alege clientul',
  'trainerWidgets.choose.none': 'Niciun client nu partajează aceste date.',
  'dashboard.action': '{action}: {widget}',
  'dashboard.add': 'Adaugă un widget',
  'dashboard.added': 'Widget adăugat: {widget}',
  'dashboard.cancel': 'Renunță',
  'dashboard.configure': 'Configurează',
  'dashboard.done': 'Gata',
  'dashboard.moved': '{widget}: poziția {position} din {total}',
  'dashboard.moveDown': 'Mută jos',
  'dashboard.moveUp': 'Mută sus',
  'dashboard.remove': 'Elimină',
  'dashboard.removed': 'Widget eliminat: {widget}',
  'dashboard.reset': 'Revino la aranjamentul implicit',
  'dashboard.resized': '{widget}: {size}',
  'dashboard.size': 'Mărime',
  'dashboard.size.large': 'Mare',
  'dashboard.size.medium': 'Mediu',
  'dashboard.size.small': 'Mic',
  'conn.trainerHome': 'Panou antrenor',
  'dashboard.configured': 'Widget configurat: {widget}',
  'trainerHome.empty': 'Adaugă un widget ca să-ți vezi clienții aici.',
  'trainerHome.title': 'Panou antrenor',
  'widgets.nutrients.title': 'Nutrienți și ținte',
  'widgets.nutrients.empty': 'Nu ai încă ținte pentru nutrienți.',
  'widgets.nutrients.set': 'Setează ținte',
  'widgets.week.title': 'Energia pe 7 zile',
  'widgets.week.empty': 'Nicio intrare de mâncare în ultimele 7 zile.',
  'widgets.week.x': 'Ziua',
  'widgets.week.y': 'Energie ({unit})',
  'widgets.repeat.title': 'Repetă o intrare recentă',
  'widgets.repeat.empty': 'Nu ai nicio intrare azi.',
  'widgets.repeat.action': 'Repetă: {food}',
  'widgets.repeat.unnamed': 'intrarea de azi',
  'widgets.energy.title': 'Adaugă energie',
  'widgets.energy.action': 'Adaugă energie',
  'widgets.oneRm.title': 'Estimare 1RM',
  'widgets.oneRm.pick': 'Alege exercițiul',
  'widgets.oneRm.unset': 'Alege un exercițiu pentru estimare.',
  'widgets.oneRm.none': 'Niciun set confirmat pentru acest exercițiu.',
  'widgets.oneRm.noExercises': 'Nu ai încă exerciții.',
  'widgets.plates.title': 'Calculator de discuri',
  'widgets.plates.action': 'Deschide calculatorul',
  'widgets.reminders.title': 'Mementouri de exerciții',
  'widgets.reminders.empty': 'Niciun memento de exercițiu.',
  'widgets.notes.title': 'Notele antrenorului',
  'widgets.notes.empty': 'Nicio notă necitită.',
  'widgets.notes.item': '{author}: {body}',
  'widgets.notes.open': 'Deschide sesiunea',
} as const satisfies Record<string, string>;

export type WidgetsKey = keyof typeof roWidgets;

type Params<K extends WidgetsKey> = (typeof roWidgets)[K] extends `${string}{${string}}${string}`
  ? [params: Record<string, string>]
  : [];

/** The text of a widgets key; `{name}` placeholders are filled from `params` (never parsed as markup). */
export function tWidgets<K extends WidgetsKey>(key: K, ...args: Params<K>): string {
  const text: string = roWidgets[key];
  const params = args[0];
  return params ? text.replace(/\{(\w+)\}/g, (whole, name: string) => params[name] ?? whole) : text;
}
