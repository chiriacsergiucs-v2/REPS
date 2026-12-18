// One CSV, picked as a file or pasted as text, into the import wizard (SCR-050 step 1; Task 740, Question 761). A picked
// file's own bytes go through decodeCsvText and the SHA-256 fingerprint exactly as the web's chosen file does
// (apps/web/src/domains/transfer/ui/FileScreen.tsx), so the fingerprint equals the web's for the same file; a pasted text
// is a separate path whose bytes are its UTF-8 encoding. An unreadable file clears the step and shows the unreadable
// message, as on the web.
import { decodeCsvText, EMPTY_MAPPING, updateWizard } from '@reps/domain-transfer';
import { sha256Hex } from './hash.ts';

/** Decodes the bytes and puts the file (name, text, fingerprint) on the wizard; false when they are not a CSV text. */
export function applyCsvBytes(name: string, bytes: Uint8Array): boolean {
  const text = decodeCsvText(bytes);
  if (!text.ok) {
    updateWizard({ file: null, unreadable: true, fixes: {}, links: {}, mapping: EMPTY_MAPPING });
    return false;
  }
  updateWizard({
    file: { name, text: text.value, fingerprint: sha256Hex(bytes) },
    unreadable: false,
    fixes: {},
    links: {},
    mapping: EMPTY_MAPPING,
  });
  return true;
}

/** The unreadable state, for a file the device could not read at all. */
export function markUnreadable(): void {
  updateWizard({ file: null, unreadable: true, fixes: {}, links: {}, mapping: EMPTY_MAPPING });
}
