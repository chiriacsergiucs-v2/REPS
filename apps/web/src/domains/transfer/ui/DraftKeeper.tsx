// The import wizard's same-device draft (G-075, D-453; ADR-010): `WizardDraftKeeper` writes the editing state to the
// device store whenever it changes (mounted with every import route by src/app); `ResumePanel` on SCR-050 offers the
// stored draft after a reload or after leaving, and `SentImportNotice` points to the SCR-054 result of an import that
// was resent at launch and answered. The draft holds journal data: it is removed when the import is sent, on
// "Anulează importul" and at sign-out, and it is never logged (QG-05).
import { useCallback, useEffect, useRef, useState, type ReactElement } from 'react';
import { t } from '@reps/i18n';
import { Button, ConfirmDialog, ReadError, useFocusWhenLost } from '../../../ui-kit/index.ts';
import type { ImportDraft } from '@reps/domain-transfer/model';
import type { TransferContext } from './shared.tsx';
import {
  draftOf,
  dropRefusedImport,
  restoreWizard,
  sentImportFor,
  stepReady,
  wizardState,
} from '@reps/domain-transfer';
import { useRefusedImport, useSentImport, useWizard } from './wizard-hooks.ts';
import './transfer.css';

export function WizardDraftKeeper({ ctx }: { ctx: TransferContext }): ReactElement | null {
  const state = useWizard(ctx.accountId);
  const { data } = ctx;
  const saved = useRef<ImportDraft | null>(null);
  const [failed, setFailed] = useState(false);
  const save = useCallback(
    (draft: ImportDraft) => {
      saved.current = draft;
      void data.saveImportDraft(draft).then((result) => {
        // A newer draft, or none, has taken this one's place: its answer says nothing about what is shown now.
        if (saved.current !== draft) return;
        // A draft that did not reach the device does not count as saved, so the next run writes it again.
        if (!result.ok) saved.current = null;
        setFailed(!result.ok);
      });
    },
    [data],
  );
  useEffect(() => {
    const draft = draftOf(state);
    // The draft carries the whole file text: write it only when one of its pieces changed, not on every wizard change.
    if (!draft) {
      saved.current = null; // the draft was removed (sent, cancelled): the next draft is always written
      return;
    }
    if (sameDraft(saved.current, draft)) return;
    save(draft);
  }, [state, save]);
  // A draft that was since sent or cancelled has nothing left to save.
  if (!failed || !draftOf(state)) return null;
  const retry = () => {
    const draft = draftOf(state);
    if (draft) save(draft);
  };
  return (
    <p role="alert" className="import__resume">
      {t('import.draftFailed')}{' '}
      <Button variant="text" onPress={retry}>
        {t('action.retry')}
      </Button>
    </p>
  );
}

/** The wizard store replaces a piece when it changes, so the same references mean the same draft. */
function sameDraft(a: ImportDraft | null, b: ImportDraft): boolean {
  return (
    a !== null &&
    a.accountId === b.accountId &&
    a.file === b.file &&
    a.format === b.format &&
    a.mapping === b.mapping &&
    a.links === b.links &&
    a.fixes === b.fixes &&
    a.loadReading === b.loadReading
  );
}

/** SCR-050: "Reia importul" / "Renunță" for the stored draft; shown only while the wizard holds no file. */
export function ResumePanel({ ctx }: { ctx: TransferContext }): ReactElement | null {
  const state = useWizard(ctx.accountId);
  const [draft, setDraft] = useState<ImportDraft | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [failed, setFailed] = useState<'read' | 'discard' | null>(null);
  const [attempt, setAttempt] = useState(0);
  const { data, accountId } = ctx;
  const empty = state.file === null;
  // A discarded draft takes the section, and the focused button, with it.
  useFocusWhenLost(draft !== null, () => document.querySelector<HTMLElement>('main h1'));
  useEffect(() => {
    if (!empty) return;
    let live = true;
    void data.readImportDraft(accountId).then((read) => {
      if (!live) return;
      if (read.ok) setDraft(read.value);
      setFailed(read.ok ? null : 'read');
    });
    return () => {
      live = false;
    };
  }, [empty, data, accountId, attempt]);
  if (!empty) return null;
  if (failed === 'read') return <ReadError text={t('error.generic')} onRetry={() => setAttempt((n) => n + 1)} />;
  if (!draft) return null;

  const resume = () => {
    restoreWizard(draft);
    const restored = wizardState();
    if (stepReady(restored, 3)) ctx.nav.go(ctx.nav.exercises);
    else if (stepReady(restored, 2)) ctx.nav.go(ctx.nav.columns);
  };
  const discard = () => {
    setConfirming(false);
    setFailed(null); // a second failure is announced again
    void data.discardImportDraft(accountId).then((done) => {
      if (done.ok) setDraft(null);
      else setFailed('discard');
    });
  };
  return (
    <section aria-label={t('import.resume.title')} className="card import__resume">
      <p role="status">{t('import.resume.title')}</p>
      <p>{t('import.resume.file', { name: draft.file.name })}</p>
      <Button variant="primary" onPress={resume}>
        {t('import.resume.continue')}
      </Button>
      <Button variant="text" onPress={() => setConfirming(true)}>
        {t('import.resume.discard')}
      </Button>
      {failed === 'discard' ? <p role="alert">{t('error.generic')}</p> : null}
      <ConfirmDialog
        open={confirming}
        title={t('import.resume.discard.title')}
        confirmLabel={t('import.resume.discard')}
        cancelLabel={t('action.cancel')}
        tone="danger"
        onConfirm={discard}
        onCancel={() => setConfirming(false)}
      />
    </section>
  );
}

/** SCR-050: the import resent at launch was answered; SCR-054 shows its result. */
export function SentImportNotice({ ctx }: { ctx: TransferContext }): ReactElement | null {
  const sent = useSentImport(ctx.accountId);
  const refused = useRefusedImport(ctx.accountId);
  // "Închide" removes its own notice.
  useFocusWhenLost(Boolean(refused), () => document.querySelector<HTMLElement>('main h1'));
  const close = () => {
    dropRefusedImport();
    // One record per account: it is removed only when it does not now hold an unseen result.
    if (!sentImportFor(ctx.accountId)) void ctx.data.discardSentImport(ctx.accountId);
  };
  return (
    <>
      {refused ? (
        <p role="alert" className="import__resume">
          {t(refused === 'consent' ? 'consent.required' : 'import.rejected')}{' '}
          <Button variant="text" onPress={close}>
            {t('action.close')}
          </Button>
        </p>
      ) : null}
      {sent ? (
        <p role="status" className="import__resume">
          {t('import.sentResult')}{' '}
          <a className="link" href={ctx.nav.href(ctx.nav.result)}>
            {t('import.sentResult.see')}
          </a>
        </p>
      ) : null}
    </>
  );
}
