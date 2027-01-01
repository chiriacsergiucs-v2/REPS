// Romanian text of the notification screens (SCR-111 and SCR-112, Task 110; proposed here, for the copy review). Kept out
// of the merged `ro` table and loaded with the settings route chunk, so the start bundle stays within its budget (QG-18,
// D-481). Typed keys as `t()` (QG-07); the keys of `PreferenceMessageKey` (identity model) are all defined here.
import { fill, type Params } from './index.ts';
export const roReminders = {
  'notifications.title': 'Notificări',
  'notifications.intro':
    'Alegerile tale se salvează, dar trimiterea mementourilor și a rezumatelor nu este încă disponibilă. Nu trimitem notificări push.',
  'notifications.appWorks':
    'Aplicația funcționează la fel și fără notificări. Poți porni sau opri fiecare memento oricând.',
  'notifications.mealLink': 'Memento pentru mese',
  'reminders.title': 'Mementouri',
  'reminders.field.kind': 'Memento pentru',
  'reminders.kind.meal_reminder': 'Mese',
  'reminders.kind.water_reminder': 'Apă',
  'reminders.kind.workout_reminder': 'Antrenament',
  'reminders.intro': 'Alege când să îți amintim să notezi o masă. Mementoul nu conține nimic din jurnalul tău.',
  'reminders.intro.water_reminder':
    'Alege când să îți amintim să bei apă. Mementoul nu conține nimic din jurnalul tău.',
  'reminders.intro.workout_reminder':
    'Alege când să îți amintim de antrenament. Mementoul nu conține nimic din jurnalul tău.',
  'reminders.appWorks': 'Aplicația funcționează la fel și fără mementouri.',
  'reminders.field.time': 'Ora',
  'reminders.field.timeHint': 'Format 24 de ore, de exemplu 13:30.',
  'reminders.field.weekdays': 'Zilele',
  'reminders.field.channel': 'Canal',
  'reminders.channel.email': 'E-mail',
  'reminders.channel.in_app': 'În aplicație',
  'reminders.zone': 'Fus orar: {zone}',
  'reminders.state.on': 'Mementoul este salvat ca pornit. Trimiterea nu este încă disponibilă.',
  'reminders.state.off': 'Mementoul este oprit.',
  'reminders.state.none': 'Nu ai setat niciun memento.',
  'reminders.save': 'Salvează mementoul',
  'reminders.switchOff': 'Oprește mementoul',
  'reminders.saved': 'Mementoul a fost salvat.',
  'reminders.switchedOff': 'Mementoul a fost oprit.',
  'reminders.stale': 'Setarea s-a schimbat în altă parte. Am încărcat varianta curentă; verific-o și salvează din nou.',
  'reminders.notSaved': 'Nu am putut salva. Încearcă din nou.',
  'reminders.error.kind': 'Tipul de memento nu este valid. Încearcă din nou.',
  'reminders.error.localTime': 'Introdu ora ca OO:MM, de la 00:00 la 23:59.',
  'reminders.error.timeZone': 'Fusul orar nu este valid. Încearcă din nou.',
  'reminders.error.weekdays': 'Alege cel puțin o zi.',
  'reminders.error.weekdaysDuplicate': 'O zi apare de două ori. Încearcă din nou.',
  'reminders.error.channel': 'Canalul nu este valid. Alege alt canal.',
  'reminders.error.digestChannel': 'Rezumatul se trimite doar prin e-mail. Alege canalul E-mail.',
  'reminders.error.enabled': 'Starea mementoului nu este validă. Încearcă din nou.',
  'reminders.error.baseRevision': 'Setarea trebuie încărcată din nou.',
} as const;

export type ReminderKey = keyof typeof roReminders;

/** The text of a reminders key; `{name}` placeholders are filled from `params` (never parsed as markup). */
export function tReminders<K extends ReminderKey>(key: K, ...args: Params<typeof roReminders, K>): string {
  return fill(roReminders[key], args[0]);
}

/** The text of a reminders key chosen at run time (a problem key). */
export function tRemindersText(key: ReminderKey, params?: Readonly<Record<string, string>>): string {
  return fill(roReminders[key], params);
}
