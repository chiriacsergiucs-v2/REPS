// Catalog issue report adapter (Task 333, was PT-630; F-135; contract C-FO-48): uploads the photos to the private bucket
// through the backend door, then calls `food_report_catalog_issue` through `runCommand` (C-PL-01), and reads the
// owner's reports under row-level security. A failed upload ends the save before the command, so no report is created.
// The object names come from the operation id and the photo's position, so a retry with the same id sends the same
// paths and the server keeps one report (ADR-010): a changed report needs a new operation id. A file uploaded by a save
// that was given up stays in the owner's folder. Writes no log line (QG-05).
import { query, readError, runCommand, uploadFile, type CommandError, type CommandName } from '@reps/backend';
import type { CommonCommandError, Invalid } from '@reps/shared/errors';
import type { AccountId, Uuid } from '@reps/shared/ids';
import { err, ok, type Result } from '@reps/shared/result';
import type { CatalogIssueReport, ReportPhoto } from '../model/catalog-issue.ts';
import type { CommandOptions, ReadError } from './index.ts';

const REPORT: CommandName = 'food_report_catalog_issue';
const BUCKET = 'food-catalog-issue-photos';
const EXTENSIONS: Readonly<Record<string, string>> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

/** A prepared photo: a browser `Blob`, or (the phone) its type, size and bytes. */
export type UploadPhoto = ReportPhoto & (Blob | { data: ArrayBuffer });

export type CatalogIssue = {
  reportId: Uuid;
  description: string | null;
  photos: { position: number; storagePath: string }[];
  createdAt: string;
};

/** The server's refusals, and the storage service's refusal of the photo at the 1-based `position`. */
export type CatalogIssueError =
  | Invalid<'operationId' | 'report' | 'description' | 'photoPaths'>
  | { kind: 'upload_refused'; position: number }
  | CommonCommandError;

export interface FoodCatalogIssues {
  /** C-FO-48: `report` comes from `prepareCatalogIssue`, so its photos carry no metadata. */
  reportCatalogIssue<P extends UploadPhoto>(
    report: CatalogIssueReport<P>,
    opts: CommandOptions,
  ): Promise<Result<CatalogIssue, CommandError<CatalogIssueError>>>;
  /** The owner's own reports, newest first (row-level security decides). */
  listCatalogIssues(input: { accountId: AccountId }): Promise<Result<CatalogIssue[], ReadError>>;
}

type ReportRow = { reportId: Uuid; description: string | null; createdAt: string };
type PhotoRow = { reportId: Uuid; position: number; storagePath: string };

export const foodCatalogIssues: FoodCatalogIssues = {
  async reportCatalogIssue(report, opts) {
    const photoPaths: string[] = [];
    for (const [index, photo] of report.photos.entries()) {
      const position = index + 1;
      const path = `${opts.accountId}/${opts.operationId}/${position}.${EXTENSIONS[photo.type]}`;
      const prepared: UploadPhoto = photo;
      const body = 'data' in prepared ? prepared.data : prepared;
      const sent = await uploadFile(BUCKET, path, body, photo.type);
      if (sent.kind === 'refused') return err({ kind: 'upload_refused', position });
      if (sent.kind !== 'stored') return err(sent);
      photoPaths.push(path);
    }
    return runCommand<CatalogIssue, CatalogIssueError>(
      REPORT,
      { p_report: { description: report.description, photoPaths } },
      opts,
    );
  },
  async listCatalogIssues({ accountId }) {
    const reports = await query<ReportRow>(
      'food_catalog_issue_reports',
      'reportId:id,description,createdAt:created_at',
      { client_id: accountId },
    );
    if (!reports.ok) return err(readError(reports.error));
    const photos = await query<PhotoRow>(
      'food_catalog_issue_photos',
      'reportId:report_id,position,storagePath:storage_path',
      { client_id: accountId },
    );
    if (!photos.ok) return err(readError(photos.error));
    return ok(
      [...reports.value]
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .map((row) => ({
          ...row,
          photos: photos.value
            .filter((photo) => photo.reportId === row.reportId)
            .sort((a, b) => a.position - b.position)
            .map(({ position, storagePath }) => ({ position, storagePath })),
        })),
    );
  },
};
