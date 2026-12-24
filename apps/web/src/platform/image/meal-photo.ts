// Meal photo preparation (Task 413, PF-007): a chosen file is made ready on the device before anything stores it. The
// size reduction and the re-encode, which drops location metadata, belong to the shared resize helper (Task 345,
// ./resize): this file adds only the refusal of a non-image file. No network call, no log line, no domain import
// (EN-5, QG-05, QG-08). Failures are typed values (ADR-012, QG-15); the message a person reads is the caller's.
import { err, type Result } from '@reps/shared/result';
import { resizeImage, type ResizeError } from './resize';

export type MealPhotoError = { kind: 'not_an_image' } | ResizeError;

/** The photo to store: always the re-encoded output of `resizeImage`, never the chosen file itself. */
export async function prepareMealPhoto(file: Blob): Promise<Result<Blob, MealPhotoError>> {
  if (!file.type.startsWith('image/')) return err({ kind: 'not_an_image' });
  return resizeImage(file);
}
