// Romanian keys of the history screen (Task 218, PF-051; SCR-065) `charts.*`, next to the chart component's `chart.*`
// keys (Task 217). Kept in its own table so domain work does not collide; merged into `ro`. All texts are proposed
// here, for the copy review.
export const roHistory = {
  'charts.title': 'Istoric',
  'charts.intro': 'Mâncarea și antrenamentele tale pe ultimele zile. Le vezi doar tu.',
  'charts.range': 'Perioada',
  'charts.range.7': 'Ultimele 7 zile',
  'charts.range.30': 'Ultimele 30 de zile',
  'charts.range.90': 'Ultimele 90 de zile',
  'charts.period': '{from} – {to}',
  'charts.food.heading': 'Mâncare',
  'charts.food.title': 'Energie înregistrată pe zi',
  'charts.food.y': 'Energie ({unit})',
  'charts.x': 'Ziua',
  'charts.weekday.1': 'L',
  'charts.weekday.2': 'Ma',
  'charts.weekday.3': 'Mi',
  'charts.weekday.4': 'J',
  'charts.weekday.5': 'V',
  'charts.weekday.6': 'S',
  'charts.weekday.7': 'D',
  'charts.food.notEnough':
    'Nu sunt destule date pentru o tendință: ai nevoie de mâncare înregistrată în cel puțin 5 din ultimele 7 zile.',
  'charts.food.empty': 'Nicio intrare de mâncare în această perioadă.',
  'charts.strength.heading': 'Antrenamente',
  'charts.strength.title': 'Seturi pe zi',
  'charts.strength.y': 'Seturi',
  'charts.strength.empty': 'Niciun antrenament în această perioadă.',
  'charts.total': 'total {count}',
  'charts.loadFailed': 'Istoricul nu s-a putut încărca.',
} as const satisfies Record<string, string>;
