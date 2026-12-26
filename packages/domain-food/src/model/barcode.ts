// Barcode scan result (Task 254, PT-506; F-015): what one read code leads to. A code that fails the format or check
// digit rules is `unreadable` and is never sent to the database. Pure; the lookup is handed in.
import type { Result } from '@reps/shared/result';
import type { CatalogProduct } from './catalog.ts';
import { validateCode } from './gtin.ts';

export type ScanResult<Own = never> =
  | { kind: 'own'; food: Own }
  | { kind: 'found'; product: CatalogProduct }
  | { kind: 'not_found' }
  | { kind: 'unreadable' }
  | { kind: 'failed'; error: { kind: string } };

/** `ownLookup` (Task 291) is asked first: the person's own food with the code wins over the catalog. */
export async function resolveScannedCode<Own = never>(
  value: string,
  lookup: (code: string) => Promise<Result<CatalogProduct, { kind: string }>>,
  ownLookup?: (code: string) => Promise<Result<Own | null, { kind: string }>>,
): Promise<ScanResult<Own>> {
  const code = validateCode(value);
  if (!code.ok) return { kind: 'unreadable' };
  if (ownLookup) {
    const own = await ownLookup(code.value);
    // A failed read of the own foods is not "no own food" (QG-15).
    if (!own.ok) return { kind: 'failed', error: own.error };
    if (own.value !== null) return { kind: 'own', food: own.value };
  }
  const found = await lookup(code.value);
  if (found.ok) return { kind: 'found', product: found.value };
  if (found.error.kind === 'not_found') return { kind: 'not_found' };
  return { kind: 'failed', error: found.error };
}
