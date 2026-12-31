// The import wizard's same-device draft (G-075, D-453; ADR-010), native: `WizardDraftKeeper` writes the editing state to the
// device store whenever it changes (mounted by step 1, which stays mounted under the later steps); `ResumePanel` on step 1 offers the stored draft; and
// `SentImportNotice` points to the step 5 result of an import that was resent at launch and answered. The draft holds
// journal data: it is removed when the import is sent, on "Anulează importul" and at an explicit sign-out (the session provider
// discards it with the kept result, D-453), and it is never logged (QG-05). An ended session elsewhere leaves it, keyed by account.
import {
  type ImportDraft,
  draftOf,
  dropRefusedImport,
  restoreWizard,
  sentImportFor,
  stepReady,
  wizardState,
} from '@reps/domain-transfer';
import { t } from '@reps/i18n';
import { AppText, Button, Card, ConfirmDialog, StatusBanner } from '@reps/ui-native';
import { useEffect, useRef, useState } from 'react';
import { RetryBlock } from '../RetryBlock.tsx';
import { Row } from '../ui.tsx';
import { setRetrySave } from './draft-failed.tsx';
import type { TransferContext } from './shared.tsx';
import { useRefusedImport, useSentImport, useWizard } from './wizard-hooks.ts';

export function WizardDraftKeeper({ ctx }: { ctx: TransferContext }): null {
  const state = useWizard(ctx.accountId);
  const { data } = ctx;
  const newest = useRef<ImportDraft | null>(null);
  useEffect(() => {
    const draft = draftOf(state);
    newest.current = draft;
    // A draft that was since sent or cancelled has nothing left to save.
    if (!draft) return setRetrySave(null);
    const save = () =>
      void data.saveImportDraft(draft).then((result) => {
        // A newer draft, or none, has taken this one's place: its answer says nothing about what is shown now.
        if (newest.current === draft) setRetrySave(result.ok ? null : save);
      });
    save();
  }, [state, data]);
  useEffect(
    () => () => {
      newest.current = null;
      setRetrySave(null);
    },
    [],
  );
  return null;
}

/** Step 1: "Reia importul" / "Renunță" for the stored draft; shown only while the wizard holds no file. */
export function ResumePanel({ ctx }: { ctx: TransferContext }) {
  const state = useWizard(ctx.accountId);
  const [draft, setDraft] = useState<ImportDraft | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [failed, setFailed] = useState<'read' | 'discard' | null>(null);
  const [attempt, setAttempt] = useState(0);
  const { data, accountId } = ctx;
  const empty = state.file === null;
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
  if (failed === 'read') return <RetryBlock text={t('error.generic')} onRetry={() => setAttempt((n) => n + 1)} />;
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
    <Card>
      <AppText>{t('import.resume.title')}</AppText>
      <AppText variant="caption" color="muted">
        {t('import.resume.file', { name: draft.file.name })}
      </AppText>
      <Row>
        <Button variant="secondary" label={t('import.resume.continue')} onPress={resume} />
        <Button label={t('import.resume.discard')} variant="danger" onPress={() => setConfirming(true)} />
      </Row>
      {failed === 'discard' ? <StatusBanner tone="error" message={t('error.generic')} /> : null}
      <ConfirmDialog
        open={confirming}
        title={t('import.resume.discard.title')}
        confirmLabel={t('import.resume.discard')}
        cancelLabel={t('action.cancel')}
        tone="danger"
        onConfirm={discard}
        onCancel={() => setConfirming(false)}
      />
    </Card>
  );
}

/** Step 1: the import resent at launch was answered; step 5 shows its result. */
export function SentImportNotice({ ctx }: { ctx: TransferContext }) {
  const sent = useSentImport(ctx.accountId);
  const refused = useRefusedImport(ctx.accountId);
  const close = () => {
    dropRefusedImport();
    // One record per account: it is removed only when it does not now hold an unseen result.
    if (!sentImportFor(ctx.accountId)) void ctx.data.discardSentImport(ctx.accountId);
  };
  return (
    <>
      {refused ? (
        <Card>
          <StatusBanner tone="error" message={t(refused === 'consent' ? 'consent.required' : 'import.rejected')} />
          <Button label={t('action.close')} variant="secondary" onPress={close} />
        </Card>
      ) : null}
      {sent ? (
        <Card>
          <AppText>{t('import.sentResult')}</AppText>
          <Button label={t('import.sentResult.see')} variant="secondary" onPress={() => ctx.nav.go(ctx.nav.result)} />
        </Card>
      ) : null}
    </>
  );
}
