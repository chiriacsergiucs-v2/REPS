// The device's FIT decoder (Task 275, F-126). The one place that imports `fit-file-parser` 6.2.12 (MIT, exact pin; Task
// 275 AC 3, T-180, QG-08): the file is decoded on this phone only, with no upload, no storage and no network call
// (EN-5). Strict mode with the CRC check on, so a damaged or truncated file is refused whole and never returned as
// partial data (QG-15). The library's message can name offsets of the file; it is dropped, and no value of the file is
// logged (QG-05). The model turns the decoded structure into records (`fitActivitiesFrom`).
import FitParser from 'fit-file-parser';
import { err, ok, type Result } from '@reps/shared/result';

/** The most bytes decoded: a larger file is refused as unreadable before it is read (a guard, not a clamp). */
export const FIT_MAX_BYTES = 10 * 1024 * 1024;

export type FitDecodeError = { kind: 'fit_unreadable' };
/** The decoded file in the shape the transfer model reads (lengths in metres). */
export type DecodedFit = Awaited<ReturnType<FitParser['parseAsync']>>;

export async function decodeFitFile(bytes: Uint8Array): Promise<Result<DecodedFit, FitDecodeError>> {
  if (bytes.byteLength === 0 || bytes.byteLength > FIT_MAX_BYTES) return err({ kind: 'fit_unreadable' });
  const copy = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
  try {
    return ok(await new FitParser({ force: false, strict: true, lengthUnit: 'm', mode: 'list' }).parseAsync(copy));
  } catch {
    return err({ kind: 'fit_unreadable' });
  }
}
