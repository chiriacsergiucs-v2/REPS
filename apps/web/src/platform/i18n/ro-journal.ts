// Romanian keys of SCR-010 Journal today (FLOW 12, WP-045). Kept in its own table so domain work does not collide;
// merged into `ro`. Texts are the FLOW 05 copy register (docs/flow-05/screens.md › Copy register; `journal.title`
// [B:873], the rest "proposed copy").
export const roJournal = {
  'journal.title': 'Jurnal',
  'journal.food.heading': 'Mâncare',
  'journal.workout.heading': 'Antrenament',
  'journal.food.empty': 'Nicio intrare azi.',
  'journal.lastSession': 'Ultimul: {date} · {sets}',
  'journal.seeDay': 'Vezi ziua',
} as const;
