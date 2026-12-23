// The system print dialog for a document built on this device (Task 896; web: window.print), where the person can also
// save a PDF. expo-print gets the HTML as a string; the document names no address, so nothing is fetched (EN-5, QG-08).
// No file is written by the app. Logs carry a code only (QG-05).
import * as Print from 'expo-print';
import { logUnexpected } from '@reps/shared/logger';

/** Resolves false when the dialog could not be opened; closing it without printing is not a failure. */
export async function printHtml(html: string): Promise<boolean> {
  try {
    await Print.printAsync({ html });
    return true;
  } catch (error) {
    // iOS rejects with this code when the person closes the dialog.
    if ((error as { code?: unknown } | null)?.code === 'ERR_PRINT_INCOMPLETE') return true;
    logUnexpected({ source: 'print', code: 'print_failed' });
    return false;
  }
}
