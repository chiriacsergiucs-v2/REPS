// Report a missing or wrong catalog product from the scan fallback sheet (Task 335; F-135): a description and photos,
// sent through the catalog issue adapter (Task 333) under the report rules (Task 332). Each photo is re-encoded on the
// device first, so no location metadata is uploaded. A failed send keeps the text and the photos and offers a retry;
// the same report resends the same operation id (ADR-010). Nothing typed is logged (QG-05). All text through t().
import { useEffect, useId, useRef, useState, type ReactElement } from 'react';
import { t, type MessageKey } from '@reps/i18n';
import { tReport } from '@reps/i18n/catalog-report';
import { pendingKey, runWithPending } from '@reps/backend';
import type { AccountId } from '@reps/shared/ids';
import {
  CATALOG_ISSUE_MAX_PHOTO_BYTES,
  CATALOG_ISSUE_PHOTO_TYPES,
  foodCatalogIssues,
  prepareCatalogIssue,
  type CatalogIssueProblem,
  type FoodCatalogIssues,
} from '@reps/domain-food';
import { prepareImage, type ImageType } from '../../../platform/image/index.ts';
import { Button, TextField, useDiscardGuard, useFocusWhenLost } from '../../../ui-kit/index.ts';
import { baseCommandMessage } from './shared.ts';

/**
 * The photo written again at its own size and type. The only bound is the coded one (5 MB, Question 838): no bound on
 * pixels or edge is decided, so none is set, and the report rules check the written size. 0.92 is the canvas default
 * quality for JPEG.
 */
async function reencode(photo: Blob): Promise<Blob | null> {
  const prepared = await prepareImage(photo, {
    inputTypes: CATALOG_ISSUE_PHOTO_TYPES,
    maxInputBytes: CATALOG_ISSUE_MAX_PHOTO_BYTES,
    maxInputPixels: Number.POSITIVE_INFINITY,
    maxOutputEdge: Number.POSITIVE_INFINITY,
    maxOutputBytes: Number.POSITIVE_INFINITY,
    // WebKit cannot write WebP from a canvas, so WebP is written again as JPEG.
    outputType: photo.type === 'image/webp' ? 'image/jpeg' : (photo.type as ImageType),
    outputQuality: 0.92,
  });
  return prepared.ok ? prepared.value.blob : null;
}

type Failure =
  { key: MessageKey | 'food.scan.report.failed' | 'food.scan.report.unconfirmed' } | { refusedPhoto: number };

type Status =
  | { kind: 'idle' }
  | { kind: 'sending' }
  | { kind: 'sent' }
  | { kind: 'invalid'; problems: CatalogIssueProblem[] }
  | { kind: 'failed'; failure: Failure };

export interface CatalogReportProps {
  accountId: AccountId;
  issues?: Pick<FoodCatalogIssues, 'reportCatalogIssue'> | undefined;
  /** Told while there is typed text or a chosen photo that is not sent, so the sheet asks before closing. */
  onDirtyChange?: (dirty: boolean) => void;
}

export function CatalogReport({
  accountId,
  issues = foodCatalogIssues,
  onDirtyChange,
}: CatalogReportProps): ReactElement {
  const [open, setOpen] = useState(false);
  const [description, setDescription] = useState('');
  const [photos, setPhotos] = useState<readonly File[]>([]);
  const [status, setStatus] = useState<Status>({ kind: 'idle' });
  const inFlight = useRef(false);
  const photosId = useId();
  const sending = status.kind === 'sending';
  const dirty = status.kind !== 'sent' && (description.trim() !== '' || photos.length > 0);
  const guard = useDiscardGuard(dirty);
  useEffect(() => {
    onDirtyChange?.(dirty);
    return () => onDirtyChange?.(false);
  }, [dirty, onDirtyChange]);

  // The sent line takes the focus the removed send button held. Its region is always mounted, so it is announced.
  const sentLine = useRef<HTMLParagraphElement>(null);
  useFocusWhenLost(status.kind === 'sent', () => sentLine.current);

  const send = async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    setStatus({ kind: 'sending' });
    const prepared = await prepareCatalogIssue<Blob>({ description, photos }, reencode);
    if (!prepared.ok) {
      inFlight.current = false;
      return setStatus({ kind: 'invalid', problems: prepared.error });
    }
    // The intent is what was typed and chosen: a changed report gets a new operation id.
    const intent = {
      description: prepared.value.description,
      photos: photos.map(({ name, size, type, lastModified }) => ({ name, size, type, lastModified })),
    };
    const result = await runWithPending(
      pendingKey(accountId, 'food_report_catalog_issue', 'new'),
      intent,
      (operationId) => issues.reportCatalogIssue(prepared.value, { operationId, accountId }),
    );
    inFlight.current = false;
    if (result.ok) return setStatus({ kind: 'sent' });
    const error = result.error;
    setStatus({
      kind: 'failed',
      failure:
        error.kind === 'upload_refused'
          ? { refusedPhoto: error.position }
          : error.kind === 'unconfirmed'
            ? { key: 'food.scan.report.unconfirmed' }
            : { key: baseCommandMessage(error) ?? 'food.scan.report.failed' },
    });
  };

  const change = (apply: () => void) => {
    apply();
    setStatus({ kind: 'idle' });
  };

  const sent = status.kind === 'sent';
  const body = () => {
    if (!open) {
      return (
        <Button variant="text" onPress={() => setOpen(true)}>
          {tReport('food.scan.report.action')}
        </Button>
      );
    }
    return (
      <div className="food__report card">
        <TextField
          label={tReport('food.scan.report.description')}
          value={description}
          onChange={(value) => change(() => setDescription(value))}
          multiline
          readOnly={sending}
          autoFocus
        />
        <div className="field">
          <label htmlFor={photosId} className="field__label">
            {tReport('food.scan.report.photos')}
          </label>
          <input
            id={photosId}
            type="file"
            accept={CATALOG_ISSUE_PHOTO_TYPES.join(',')}
            multiple
            disabled={sending}
            onChange={(event) => {
              const chosen = Array.from(event.target.files ?? []);
              change(() => setPhotos(chosen));
            }}
          />
          {photos.length > 0 ? (
            <ul>
              {photos.map((photo, index) => (
                <li key={[index, photo.name].join()}>{photo.name}</li>
              ))}
            </ul>
          ) : null}
        </div>
        {status.kind === 'invalid' ? (
          <div role="alert">
            {status.problems.map((problem) => (
              <p key={[problem.messageKey, problem.position].join()}>{t(problem.messageKey)}</p>
            ))}
          </div>
        ) : null}
        {status.kind === 'failed' ? (
          <p role="alert">
            {'refusedPhoto' in status.failure
              ? tReport('food.scan.report.photoRefused', { position: String(status.failure.refusedPhoto) })
              : status.failure.key === 'food.scan.report.failed' ||
                  status.failure.key === 'food.scan.report.unconfirmed'
                ? tReport(status.failure.key)
                : t(status.failure.key)}
          </p>
        ) : null}
        <p className="food__meta">{tReport('food.scan.report.notice')}</p>
        <Button variant="secondary" busy={sending} onPress={() => void send()}>
          {status.kind === 'failed' ? t('action.retry') : tReport('food.scan.report.send')}
        </Button>
        {guard}
      </div>
    );
  };

  return (
    <>
      <p ref={sentLine} role="status" tabIndex={-1}>
        {sent ? tReport('food.scan.report.sent') : ''}
      </p>
      {sent ? null : body()}
    </>
  );
}
