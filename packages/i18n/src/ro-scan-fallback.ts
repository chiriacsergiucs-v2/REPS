// Romanian keys of the scan fallback sheet (Task 334, PF-097; UI-145) `food.scan.fallback.*`. Own table so the scan tasks
// do not collide; merged into `ro`. All texts are proposed here, for the copy review (the title and the body of the
// not-found case follow the drawing UI-145; the other two reasons are proposed).
export const roScanFallback = {
  'food.scan.fallback.title': 'Scanarea nu a mers',
  'food.scan.fallback.notFound': 'Codul nu a fost găsit. Alege cum continui; ce ai scris până acum rămâne.',
  'food.scan.fallback.wrongChoice': 'Produsul nu este cel potrivit. Alege cum continui; ce ai scris până acum rămâne.',
  'food.scan.fallback.unreadable': 'Codul nu a putut fi citit. Alege cum continui; ce ai scris până acum rămâne.',
  'food.scan.fallback.searchName': 'Caută un produs după nume',
  'food.scan.fallback.enterLabel': 'Scrie valorile de pe etichetă',
  'food.scan.fallback.cancel': 'Anulează',
  'food.scan.report.action': 'Raportează o problemă cu produsul',
  'food.scan.report.description': 'Ce produs lipsește sau ce este greșit?',
  'food.scan.report.photos': 'Fotografii',
  'food.scan.report.send': 'Trimite raportul',
  'food.scan.report.sent': 'Raportul a fost trimis. Mulțumim!',
  'food.scan.report.failed': 'Raportul nu a fost trimis. Ce ai scris rămâne; încearcă din nou.',
  'food.scan.report.unconfirmed': 'Nu știm dacă raportul a ajuns. Ce ai scris rămâne; încearcă din nou.',
  'food.scan.report.photoRefused': 'Fotografia {position} nu a fost acceptată. Alege alta.',
} as const satisfies Record<string, string>;
