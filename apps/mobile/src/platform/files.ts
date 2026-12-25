// The phone's file door for import and export (Task 740, Question 760; SCR-050, SCR-055): pick one CSV file with
// expo-document-picker and read its bytes with expo-file-system, and hand an exported CSV to the system share sheet as a
// .csv file (expo-file-system writes it to the app's cache, expo-sharing opens the sheet). No business rule here: the
// decode, the SHA-256 fingerprint and the CSV text come from the transfer feature and @reps/domain-transfer. Nothing here
// reaches the network (EN-5): expo-file-system's upload and download tasks are never called. Logs carry a code only,
// never a file name or content (QG-05).
import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { logUnexpected } from '@reps/shared/logger';

/** The MIME types a CSV arrives with on Android and iPhone; the web's input accepts `.csv,text/csv`. */
const CSV_TYPES = [
  'text/csv',
  'text/comma-separated-values',
  'application/csv',
  'application/vnd.ms-excel',
  'text/plain',
];

export type PickedFile = { name: string; bytes: Uint8Array };

/** Deletes a file in the app's cache; a failure leaves it for the system to clear. */
function removeCopy(file: File): void {
  try {
    file.delete();
  } catch {
    logUnexpected({ source: 'transfer.files', code: 'cache_delete_failed' });
  }
}

/**
 * Removes the exported CSV, JSON and picture (.png, platform/picture.ts) files from the app's cache (at sign-out). Not done right after sharing: the receiving app may
 * still be reading the file when the sheet closes.
 */
export function clearExportedCsvFiles(): void {
  try {
    for (const entry of new Directory(Paths.cache).list()) {
      if (entry instanceof File && /\.(csv|json|png)$/.test(entry.name)) removeCopy(entry);
    }
  } catch {
    logUnexpected({ source: 'transfer.files', code: 'cache_list_failed' });
  }
}

/**
 * Opens the system file picker for one CSV file and reads its bytes on this device (C-TR-01). Resolves `null` when the
 * person cancels and `'unreadable'` when the file could not be read.
 */
export async function pickCsvFile(): Promise<PickedFile | null | 'unreadable'> {
  let copy: File | null = null;
  try {
    const picked = await DocumentPicker.getDocumentAsync({
      type: CSV_TYPES,
      copyToCacheDirectory: true,
      multiple: false,
    });
    if (picked.canceled) return null;
    const asset = picked.assets[0];
    if (!asset) return null;
    copy = new File(asset.uri);
    const bytes = await copy.bytes();
    return { name: asset.name, bytes };
  } catch {
    logUnexpected({ source: 'transfer.import', code: 'file_read_failed' });
    return 'unreadable';
  } finally {
    if (copy) removeCopy(copy); // the picker's copy of the journal file goes, read or not
  }
}

/**
 * Writes an export to a file in the app's cache under the name its builder chose (the CSV exports, or the JSON of
 * formatJournalExport, Task 908), then
 * hands that file to the system share sheet (AC 2 of Task 740: a file, not text). The file is overwritten by the next
 * export of the same name; the system may clear the cache at any time. Resolves false when the sheet could not be
 * opened.
 */
export async function shareCsvFile(file: { fileName: string; text: string }): Promise<boolean> {
  try {
    if (!(await Sharing.isAvailableAsync())) {
      logUnexpected({ source: 'transfer.export', code: 'share_unavailable' });
      return false;
    }
    const out = new File(Paths.cache, file.fileName);
    out.create({ overwrite: true });
    out.writeSync(file.text);
    const json = file.fileName.endsWith('.json');
    await Sharing.shareAsync(out.uri, {
      mimeType: json ? 'application/json' : 'text/csv',
      UTI: json ? 'public.json' : 'public.comma-separated-values-text',
      dialogTitle: file.fileName,
    });
    return true;
  } catch {
    logUnexpected({ source: 'transfer.export', code: 'share_failed' });
    return false;
  }
}

/**
 * Picks one layout file (F-098, ADR-054) and reads its text. `'too_large'` is decided from the size, before the read.
 */
export async function pickJsonFile(maxBytes: number): Promise<{ text: string } | null | 'too_large' | 'unreadable'> {
  let copy: File | null = null;
  try {
    const picked = await DocumentPicker.getDocumentAsync({
      type: ['application/json', 'text/plain', 'application/octet-stream'],
      copyToCacheDirectory: true,
      multiple: false,
    });
    if (picked.canceled) return null;
    const asset = picked.assets[0];
    if (!asset) return null;
    copy = new File(asset.uri);
    if (copy.size > maxBytes) return 'too_large';
    return { text: await copy.text() };
  } catch {
    logUnexpected({ source: 'transfer.import', code: 'file_read_failed' });
    return 'unreadable';
  } finally {
    if (copy) removeCopy(copy);
  }
}
