// Romanian keys only the mobile app needs (Task 709, ADR-032). Kept in their own table so the mobile tasks do not collide
// with the web tables; merged into `ro`. Every key is "proposed here", for the copy review: the web picks a file and
// downloads a file; the phone picks a file too (Task 740) and also lets the CSV text be pasted, a separate path
// (Question 761), and hands the exported .csv file to the system share sheet. Dates are picked in the system calendar
// (Question 763), not typed.
export const roMobile = {
  'import.paste.name': 'Text lipit',
  'import.paste.label': 'Conținutul fișierului CSV',
  'import.paste.hint': 'Sau deschide foaia de calcul, copiază toate rândurile (cu antet, dacă are) și lipește-le aici.',
  'import.paste.use': 'Folosește textul',
  'export.send': 'Trimite fișierul CSV',
  // The native date picker (Question 763): the field opens the system calendar; iOS shows it in a sheet with Gata.
  'datePicker.pickDateTime': 'Alege data și ora',
  'datePicker.hint': 'Deschide calendarul',
  'datePicker.done': 'Gata',
  // Screen-reader names that tell repeated buttons apart (audit L-35, L-46).
  'a11y.itemAction': '{action}: {item}',
  'a11y.itemOptions': 'Opțiuni pentru {item}',
  'a11y.ordinalItem': '{item}, numărul {n}',
  'a11y.setItem': 'setul {n}, {summary}, {exercise}',
} as const satisfies Record<string, string>;
