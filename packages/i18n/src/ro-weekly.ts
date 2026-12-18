// Romanian keys of the chart component (Task 217, PF-051) and the weekly summary screen (Task 221, PF-052; SCR-063).
// Kept in its own table so domain work does not collide; merged into `ro`. All texts are proposed here, for the copy
// review. Plural texts hold the one, few and other forms separated by ` | `, as in `ro-transfer.ts` (RV3-012).
export const roWeekly = {
  'chart.empty': 'Nu sunt date de afișat.',
  'chart.showTable': 'Vezi valorile ca tabel',
  'chart.axes': 'Axa verticală: {y}. Axa orizontală: {x}.',
  'weekly.title': 'Săptămâna',
  'weekly.link': 'Săptămâna ta',
  'weekly.intro': 'De luni până duminică, doar datele tale. Le vezi doar tu.',
  'weekly.range': '{from} – {to}',
  'weekly.previous': 'Săptămâna dinainte',
  'weekly.next': 'Săptămâna următoare',
  'weekly.thisWeek': 'Săptămâna aceasta',
  'weekly.food.heading': 'Mâncare',
  'weekly.food.total': 'Energie înregistrată {value} {unit}',
  'weekly.food.line': '{total} · {entries}',
  'weekly.food.entries': '1 intrare | {count} intrări | {count} de intrări',
  'weekly.food.empty': 'Nicio intrare de mâncare în această săptămână.',
  'weekly.strength.heading': 'Antrenamente',
  'weekly.strength.sessions': '1 sesiune | {count} sesiuni | {count} de sesiuni',
  'weekly.strength.sets': '1 serie | {count} serii | {count} de serii',
  'weekly.strength.reps': '1 repetare | {count} repetări | {count} de repetări',
  'weekly.strength.empty': 'Niciun antrenament în această săptămână.',
  'weekly.empty': 'Nu ai date în această săptămână.',
  'weekly.loadFailed': 'Săptămâna nu s-a putut încărca.',
} as const satisfies Record<string, string>;
