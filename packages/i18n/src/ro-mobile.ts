// Romanian keys only the mobile app needs (Task 709, ADR-032). Kept in their own table so the mobile tasks do not collide
// with the web tables; merged into `ro`. Every key is "proposed here", for the copy review: the web picks a file and
// downloads a file, the phone (until a file picker and a file-sharing package are pinned, follow-up task) pastes the CSV
// text and hands the exported CSV to the system share sheet.
export const roMobile = {
  'import.paste.name': 'Text lipit',
  'import.paste.label': 'Conținutul fișierului CSV',
  'import.paste.hint':
    'Deschide foaia de calcul, copiază toate rândurile (cu antet, dacă are) și lipește-le aici. Alegerea unui fișier de pe telefon vine într-o versiune următoare.',
  'import.paste.use': 'Folosește textul',
  'export.send': 'Trimite fișierul CSV',
} as const satisfies Record<string, string>;
