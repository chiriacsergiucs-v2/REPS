// The import wizard's same-device draft (G-075, D-453; ADR-010), native: `WizardDraftKeeper` writes the editing state to the
// device store whenever it changes (mounted by step 1, which stays mounted under the later steps); `ResumePanel` on step 1 offers the stored draft; and
// `SentImportNotice` points to the step 5 result of an import that was resent at launch and answered. The draft holds
// journal data: it is removed when the import is sent, on "Anulează importul" and at an explicit sign-out (the session provider
// discards it with the kept result, D-453), and it is never logged (QG-05). An ended session elsewhere leaves it, keyed by account.
import { type ImportDraft, draftOf, restoreWizard, stepReady, wizardState } from '@reps/domain-transfer';
import { t } from '@reps/i18n';
import { AppText, Button, Card, ConfirmDialog } from '@reps/ui-native';
import { useEffect, useState } from 'react';
import { Row } from '../ui.tsx';
import type { TransferContext } from './shared.tsx';
import { useSentImport, useWizard } from './wizard-hooks.ts';

export function WizardDraftKeeper({ ctx }: { ctx: TransferContext }): null {
  const state = useWizard(ctx.accountId);
  const { data } = ctx;
  useEffect(() => {
    const draft = draftOf(state);
    if (draft) void data.saveImportDraft(draft);
  }, [state, data]);
  return null;
}

/** Step 1: "Reia importul" / "Renunță" for the stored draft; shown only while the wizard holds no file. */
export function ResumePanel({ ctx }: { ctx: TransferContext }) {
  const state = useWizard(ctx.accountId);
  const [draft, setDraft] = useState<ImportDraft | null>(null);
  const [confirming, setConfirming] = useState(false);
  const { data, accountId } = ctx;
  const empty = state.file === null;
  useEffect(() => {
    if (!empty) return;
    let live = true;
    void data.readImportDraft(accountId).then((read) => {
      if (live && read.ok) setDraft(read.value);
    });
    return () => {
      live = false;
    };
  }, [empty, data, accountId]);
  if (!empty || !draft) return null;

  const resume = () => {
    restoreWizard(draft);
    const restored = wizardState();
    if (stepReady(restored, 3)) ctx.nav.go(ctx.nav.exercises);
    else if (stepReady(restored, 2)) ctx.nav.go(ctx.nav.columns);
  };
  const discard = () => {
    void data.discardImportDraft(accountId);
    setDraft(null);
    setConfirming(false);
  };
  return (
    <Card>
      <AppText>{t('import.resume.title')}</AppText>
      <AppText variant="caption" color="muted">
        {t('import.resume.file', { name: draft.file.name })}
      </AppText>
      <Row>
        <Button label={t('import.resume.continue')} onPress={resume} />
        <Button label={t('import.resume.discard')} variant="danger" onPress={() => setConfirming(true)} />
      </Row>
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
  if (!sent) return null;
  return (
    <Card>
      <AppText>{t('import.sentResult')}</AppText>
      <Button label={t('import.sentResult.see')} variant="secondary" onPress={() => ctx.nav.go(ctx.nav.result)} />
    </Card>
  );
}
