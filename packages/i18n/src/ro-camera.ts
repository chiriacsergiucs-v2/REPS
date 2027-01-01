// Romanian keys of the camera and code reader (Task 253, PF-003; F-015) `camera.*`. Kept in its own table so the scan tasks
// do not collide; merged into `ro`. All texts are proposed here, for the copy review (Question 783). They explain what
// happened and what to do next, and every one leaves the manual route open (the manual label entry of F-014).
export const roCamera = {
  'camera.denied':
    'Aplicația nu are acces la cameră. Permite camera din setările browserului sau introdu datele de pe etichetă.',
  'camera.denied.app':
    'Aplicația nu are acces la cameră. Permite camera din setările telefonului sau introdu datele de pe etichetă.',
  // The system's permission question on the phone (app.config.ts).
  'camera.permission.app': 'Reps folosește camera pentru a citi codul de bare al unui produs.',
  'camera.unavailable':
    'Camera nu poate fi pornită acum. Închide alte aplicații care o folosesc sau introdu datele de pe etichetă.',
  'camera.unsupported':
    'Acest dispozitiv nu poate citi coduri de bare. Caută produsul după nume sau introdu datele de pe etichetă.',
} as const satisfies Record<string, string>;
