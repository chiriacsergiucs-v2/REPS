// Romanian text of the failed-scan report (Task 335, F-135). Proposed copy. Kept out of the merged `ro` table and loaded
// with the report component, so it leaves a build without the feature (T-201).
import { fill, type Params } from './index.ts';

export const roCatalogReport = {
  'food.scan.report.action': 'Raportează o problemă cu produsul',
  'food.scan.report.description': 'Ce produs lipsește sau ce este greșit?',
  'food.scan.report.photos': 'Fotografii',
  'food.scan.report.takePhoto': 'Fă o fotografie',
  'food.scan.report.choosePhotos': 'Alege fotografii',
  'food.scan.report.photoName': 'Fotografia {position}',
  'food.scan.report.removePhoto': 'Elimină fotografia {position}',
  'food.scan.report.notice':
    'Trimitem descrierea și fotografiile alese. Datele de localizare sunt eliminate din fotografii.',
  'food.scan.report.send': 'Trimite raportul',
  'food.scan.report.sent': 'Raportul a fost trimis. Mulțumim!',
  'food.scan.report.failed': 'Raportul nu a fost trimis. Ce ai scris rămâne; încearcă din nou.',
  'food.scan.report.unconfirmed': 'Nu știm dacă raportul a ajuns. Ce ai scris rămâne; încearcă din nou.',
  'food.scan.report.photoRefused': 'Fotografia {position} nu a fost acceptată. Alege alta.',
} as const satisfies Record<string, string>;

export type CatalogReportKey = keyof typeof roCatalogReport;

/** The text of a report key; `{name}` placeholders are filled from `params` (never parsed as markup). */
export function tReport<K extends CatalogReportKey>(key: K, ...args: Params<typeof roCatalogReport, K>): string {
  return fill(roCatalogReport[key], args[0]);
}
