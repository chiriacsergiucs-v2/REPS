// Romanian keys only the mobile app needs (Task 709, ADR-032). Kept in their own table so the mobile tasks do not collide
// with the web tables; merged into `ro`. Every key is "proposed here", for the copy review: the web picks a file and
// downloads a file; the phone picks a file too (Task 740) and also lets the CSV text be pasted, a separate path
// (Question 761), and hands the exported .csv file to the system share sheet.
export const roMobile = {
  'import.paste.name': 'Text lipit',
  'import.paste.label': 'Conținutul fișierului CSV',
  'import.paste.hint': 'Sau deschide foaia de calcul, copiază toate rândurile (cu antet, dacă are) și lipește-le aici.',
  'import.paste.use': 'Folosește textul',
  'export.send': 'Trimite fișierul CSV',
} as const satisfies Record<string, string>;
