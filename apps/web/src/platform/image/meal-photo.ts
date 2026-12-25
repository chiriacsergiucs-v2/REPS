// Meal photo preparation (Task 413, PF-007): a chosen file is made ready on the device before anything stores it. The
// size reduction and the re-encode, which drops location metadata, belong to the shared helper (Task 345, ./index):
// this file only hands the photo to it. The bounds are not owner-approved yet (Task 345 AC 4), so the caller passes
// them. No network call, no log line, no domain import (EN-5, QG-05, QG-08).
import { ok, type Result } from '@reps/shared/result';
import { prepareImage, type ImageError, type ImageLimits } from './index.ts';

export type MealPhotoError = ImageError;

/** The photo to store: always the re-encoded output of `prepareImage`, never the chosen file itself. */
export async function prepareMealPhoto(file: Blob, limits: ImageLimits): Promise<Result<Blob, MealPhotoError>> {
  const prepared = await prepareImage(file, limits);
  return prepared.ok ? ok(prepared.value.blob) : prepared;
}
