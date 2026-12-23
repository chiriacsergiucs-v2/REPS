// Barcode scan result (Task 254, PT-506; F-015): what one read code leads to. A code that fails the format or check
// digit rules is `unreadable` and is never sent to the database. Pure; the lookup is handed in.
import type { Result } from '@reps/shared/result';
import type { CatalogProduct } from './catalog.ts';
import { validateCode } from './gtin.ts';

export type ScanResult =
  | { kind: 'found'; product: CatalogProduct }
  | { kind: 'not_found' }
  | { kind: 'unreadable' }
  | { kind: 'failed'; error: { kind: string } };

export async function resolveScannedCode(
  value: string,
  lookup: (code: string) => Promise<Result<CatalogProduct, { kind: string }>>,
): Promise<ScanResult> {
  const code = validateCode(value);
  if (!code.ok) return { kind: 'unreadable' };
  const found = await lookup(code.value);
  if (found.ok) return { kind: 'found', product: found.value };
  if (found.error.kind === 'not_found') return { kind: 'not_found' };
  return { kind: 'failed', error: found.error };
}
