// Catalog issue report (Task 332, PT-629; F-135 report a missing or wrong catalog product). The limits are the owner's
// (Questions 833 and 838); the database checks them again (`food_report_catalog_issue`, the photo bucket). Every
// failing rule is returned and nothing is shortened or dropped (ADR-012, QG-15). Location metadata is removed by
// re-encoding each photo on the device (Question 833): the re-encoder is handed in by the platform, and only its output
// is in the report that may be uploaded. Pure: no network call.
import type { Invalid } from '@reps/shared/errors';
import { err, ok, type Result } from '@reps/shared/result';

export const CATALOG_ISSUE_MAX_DESCRIPTION = 2000;
export const CATALOG_ISSUE_MAX_PHOTOS = 4;
export const CATALOG_ISSUE_MAX_PHOTO_BYTES = 5_242_880;
export const CATALOG_ISSUE_PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;

/** What the rules read of a photo; a browser `Blob` fits. */
export type ReportPhoto = { type: string; size: number };

export type CatalogIssueDraft<P extends ReportPhoto> = { description: string; photos: readonly P[] };

declare const cleaned: unique symbol;

/** A checked report whose photos were all re-encoded on the device; only `prepareCatalogIssue` makes one. */
export type CatalogIssueReport<P extends ReportPhoto> = {
  description: string | null;
  photos: readonly P[];
  readonly [cleaned]: true;
};

export type CatalogIssueField = 'description' | 'photos';

export type CatalogIssueCode = 'required' | 'too_long' | 'too_many' | 'unsupported_type' | 'too_large' | 'unreadable';

export type CatalogIssueMessageKey =
  | 'food.catalogIssue.description.required'
  | 'food.catalogIssue.description.too_long'
  | 'food.catalogIssue.photos.too_many'
  | 'food.catalogIssue.photos.unsupported_type'
  | 'food.catalogIssue.photos.too_large'
  | 'food.catalogIssue.photos.unreadable';

/** A refusal; `position` is the 1-based place of the refused photo. */
export type CatalogIssueProblem = Invalid<CatalogIssueField> & {
  code: CatalogIssueCode;
  messageKey: CatalogIssueMessageKey;
  position?: number;
};

const problem = (
  field: CatalogIssueField,
  code: CatalogIssueCode,
  messageKey: CatalogIssueMessageKey,
  position?: number,
): CatalogIssueProblem => ({
  kind: 'invalid',
  field,
  code,
  messageKey,
  ...(position === undefined ? {} : { position }),
});

function photoProblem(photo: ReportPhoto, position: number): CatalogIssueProblem | null {
  if (!(CATALOG_ISSUE_PHOTO_TYPES as readonly string[]).includes(photo.type))
    return problem('photos', 'unsupported_type', 'food.catalogIssue.photos.unsupported_type', position);
  if (photo.size > CATALOG_ISSUE_MAX_PHOTO_BYTES)
    return problem('photos', 'too_large', 'food.catalogIssue.photos.too_large', position);
  return null;
}

/** Every failing rule of a draft. A report needs a description or at least one photo. */
export function catalogIssueProblems(draft: CatalogIssueDraft<ReportPhoto>): CatalogIssueProblem[] {
  const problems: CatalogIssueProblem[] = [];
  const description = draft.description.trim();
  if (description === '' && draft.photos.length === 0)
    problems.push(problem('description', 'required', 'food.catalogIssue.description.required'));
  // Characters are counted as the database counts them (code points).
  if ([...description].length > CATALOG_ISSUE_MAX_DESCRIPTION)
    problems.push(problem('description', 'too_long', 'food.catalogIssue.description.too_long'));
  if (draft.photos.length > CATALOG_ISSUE_MAX_PHOTOS)
    problems.push(problem('photos', 'too_many', 'food.catalogIssue.photos.too_many'));
  draft.photos.forEach((photo, index) => {
    const found = photoProblem(photo, index + 1);
    if (found) problems.push(found);
  });
  return problems;
}

/**
 * Checks the draft, then re-encodes each photo so that no metadata (location included) is left. `reencode` answers
 * null when it cannot write the photo. The written photo is checked again, because re-encoding can change its size.
 */
export async function prepareCatalogIssue<P extends ReportPhoto>(
  draft: CatalogIssueDraft<P>,
  reencode: (photo: P) => Promise<P | null>,
): Promise<Result<CatalogIssueReport<P>, CatalogIssueProblem[]>> {
  const problems = catalogIssueProblems(draft);
  if (problems.length > 0) return err(problems);
  const photos: P[] = [];
  for (const [index, original] of draft.photos.entries()) {
    const written = await reencode(original);
    const found = written
      ? photoProblem(written, index + 1)
      : problem('photos', 'unreadable', 'food.catalogIssue.photos.unreadable', index + 1);
    if (found) problems.push(found);
    else if (written) photos.push(written);
  }
  if (problems.length > 0) return err(problems);
  const description = draft.description.trim();
  return ok({ description: description === '' ? null : description, photos } as unknown as CatalogIssueReport<P>);
}
