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
  'export.sendFood': 'Trimite mâncarea',
  'export.sendJournal': 'Trimite tot jurnalul',
  // The native date picker (Question 763): the field opens the system calendar; iOS shows it in a sheet with Gata.
  'datePicker.pickDateTime': 'Alege data și ora',
  'datePicker.hint': 'Deschide calendarul',
  'datePicker.done': 'Gata',
  // Screen-reader names that tell repeated buttons apart (audit L-35, L-46).
  'a11y.itemOptions': 'Opțiuni pentru {item}',
  // Audit P5-08, P5-09: the phone's own wording of web texts that speak of reloading or the browser.
  'update.required.bodyApp': 'Această versiune nu mai este acceptată. Actualizează aplicația ca să continui.',
  'food.report.introApp': 'Alege perioada și vezi raportul. Îl poți tipări sau salva ca PDF.',
  // Audit P5-56: the phone cannot reload a page, and its texts ship inside the app, so new text needs an app update.
  'consent.staleApp': 'Textul acordului s-a schimbat. Actualizează aplicația ca să vezi textul nou.',
  'strength.reassign.goneApp': 'Unele seturi nu mai există. Închide ecranul, deschide-l din nou și reia mutarea.',
  // The searchable own-food picker and the stored lines of a copied recipe in the builder.
  'food.picker.search': 'Caută în listă',
  'food.picker.none': 'Nu am găsit nimic.',
  'food.picker.more': 'Afișate {shown} din {total}. Scrie mai mult ca să restrângi lista.',
  'food.recipe.storedLines': 'Ingrediente salvate ca text',
} as const satisfies Record<string, string>;
