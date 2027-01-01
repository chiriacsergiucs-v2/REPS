// Report a missing or wrong catalog product from the scan fallback sheet (F-135; web: food/ui/CatalogReport.tsx): a
// description and photos, sent through the catalog issue adapter under the report rules. Each photo is written again on
// the device first, so no location metadata is uploaded. A failed send keeps the text and the photos and offers a retry;
// the same report resends the same operation id (ADR-010). Nothing typed is logged (QG-05).
import {
  CATALOG_ISSUE_PHOTO_TYPES,
  foodCatalogIssues,
  prepareCatalogIssue,
  type CatalogIssueProblem,
} from '@reps/domain-food';
import { t } from '@reps/i18n';
import { tReport } from '@reps/i18n/catalog-report';
import type { AccountId } from '@reps/shared/ids';
import { AppText, Button, StatusBanner, TextButton, TextField } from '@reps/ui-native';
import { Fragment, useEffect, useRef, useState } from 'react';
import { pendingKey, runWithPending } from '../../platform/journal.ts';
import { pickPhotos, reencodePhoto, removePhotoCopy, type PickedPhoto } from '../../platform/photo.ts';
import { baseCommandMessage } from './forms.ts';

/** A photo on its way to the report: `data` is empty until `reencodePhoto` writes it. */
type Photo = { uri: string; type: string; size: number; data: ArrayBuffer };

// A type the rules do not accept is passed on as chosen, so the rules refuse it with their message.
const reencode = async (photo: Photo): Promise<Photo | null> => {
  const written = await reencodePhoto(photo);
  return written ? { ...written, uri: photo.uri } : null;
};

type Status =
  | { kind: 'idle' }
  | { kind: 'sending' }
  | { kind: 'sent' }
  | { kind: 'invalid'; problems: CatalogIssueProblem[] }
  | { kind: 'failed'; message: string };

export function CatalogReport({
  accountId,
  onDirtyChange,
}: {
  accountId: AccountId;
  /** Told while there is typed text or a chosen photo that is not sent, so the sheet asks before closing. */
  onDirtyChange: (dirty: boolean) => void;
}) {
  const [open, setOpen] = useState(false);
  const [description, setDescription] = useState('');
  const [photos, setPhotos] = useState<readonly PickedPhoto[]>([]);
  const [status, setStatus] = useState<Status>({ kind: 'idle' });
  const [pickProblem, setPickProblem] = useState<string | null>(null);
  const inFlight = useRef(false);
  const sending = status.kind === 'sending';
  const dirty = status.kind !== 'sent' && (description.trim() !== '' || photos.length > 0);
  useEffect(() => {
    onDirtyChange(dirty);
    return () => onDirtyChange(false);
  }, [dirty, onDirtyChange]);

  // The cache copies go when the report goes.
  const copies = useRef<string[]>([]);
  const gone = useRef(false);
  useEffect(() => {
    gone.current = false;
    const list = copies.current;
    return () => {
      gone.current = true;
      list.forEach(removePhotoCopy);
    };
  }, []);

  const pick = async (from: 'camera' | 'library') => {
    const picked = await pickPhotos(from);
    if (picked.kind !== 'photos') {
      return setPickProblem(
        t(picked.kind === 'denied' ? 'food.scan.cameraDenied' : 'food.catalogIssue.photos.unreadable'),
      );
    }
    // A pick that answers after the report is gone leaves no copy behind.
    if (gone.current) return picked.photos.forEach((photo) => removePhotoCopy(photo.uri));
    setPickProblem(null);
    if (picked.photos.length === 0) return;
    copies.current.push(...picked.photos.map((photo) => photo.uri));
    if (from === 'library') photos.forEach((photo) => removePhotoCopy(photo.uri));
    // A photo taken is added; a new choice from the library replaces the choice, as the web's file field does.
    setPhotos((before) => (from === 'camera' ? [...before, ...picked.photos] : picked.photos));
    setStatus({ kind: 'idle' });
  };

  const send = async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    setStatus({ kind: 'sending' });
    const chosen = photos.map(({ uri, type, size }) => ({ uri, type, size, data: new ArrayBuffer(0) }));
    const prepared = await prepareCatalogIssue<Photo>({ description, photos: chosen }, async (photo) =>
      (CATALOG_ISSUE_PHOTO_TYPES as readonly string[]).includes(photo.type) ? reencode(photo) : null,
    );
    if (!prepared.ok) {
      inFlight.current = false;
      return setStatus({ kind: 'invalid', problems: prepared.error });
    }
    // The intent is what was typed and chosen: a changed report gets a new operation id.
    const intent = {
      description: prepared.value.description,
      photos: photos.map(({ uri, type, size }) => ({ uri, type, size })),
    };
    const result = await runWithPending(
      pendingKey(accountId, 'food_report_catalog_issue', 'new'),
      intent,
      (operationId) => foodCatalogIssues.reportCatalogIssue(prepared.value, { operationId, accountId }),
    );
    inFlight.current = false;
    if (result.ok) return setStatus({ kind: 'sent' });
    const error = result.error;
    const known = error.kind === 'upload_refused' || error.kind === 'unconfirmed' ? null : baseCommandMessage(error);
    setStatus({
      kind: 'failed',
      message:
        error.kind === 'upload_refused'
          ? tReport('food.scan.report.photoRefused', { position: String(error.position) })
          : error.kind === 'unconfirmed'
            ? tReport('food.scan.report.unconfirmed')
            : known
              ? t(known)
              : tReport('food.scan.report.failed'),
    });
  };

  if (status.kind === 'sent') return <StatusBanner message={tReport('food.scan.report.sent')} />;
  if (!open) {
    return <Button variant="secondary" label={tReport('food.scan.report.action')} onPress={() => setOpen(true)} />;
  }
  return (
    <>
      <TextField
        label={tReport('food.scan.report.description')}
        value={description}
        multiline
        editable={!sending}
        onChangeText={(next) => {
          setDescription(next);
          setStatus({ kind: 'idle' });
        }}
      />
      <AppText>{tReport('food.scan.report.photos')}</AppText>
      <Button
        variant="secondary"
        label={tReport('food.scan.report.takePhoto')}
        disabled={sending}
        onPress={() => void pick('camera')}
      />
      <Button
        variant="secondary"
        label={tReport('food.scan.report.choosePhotos')}
        disabled={sending}
        onPress={() => void pick('library')}
      />
      {photos.map((photo, index) => (
        <Fragment key={photo.uri}>
          <AppText color="muted">
            {photo.name ?? tReport('food.scan.report.photoName', { position: String(index + 1) })}
          </AppText>
          <TextButton
            label={tReport('food.scan.report.removePhoto', { position: String(index + 1) })}
            disabled={sending}
            onPress={() => {
              removePhotoCopy(photo.uri);
              setPhotos((before) => before.filter((other) => other.uri !== photo.uri));
              setStatus({ kind: 'idle' });
            }}
          />
        </Fragment>
      ))}
      {pickProblem ? <StatusBanner tone="error" message={pickProblem} /> : null}
      {status.kind === 'invalid'
        ? status.problems.map((problem) => (
            <StatusBanner
              key={[problem.messageKey, problem.position].join()}
              tone="error"
              message={t(problem.messageKey)}
            />
          ))
        : null}
      {status.kind === 'failed' ? <StatusBanner tone="error" message={status.message} /> : null}
      <Button
        label={status.kind === 'failed' ? t('action.retry') : tReport('food.scan.report.send')}
        disabled={sending}
        onPress={() => void send()}
      />
    </>
  );
}
