// "Discard your changes?" over a half-filled add dialog (CMP-012 `dirty`): Escape, "Închide" and the system Back ask
// first, with the entry forms' texts.
import type { ReactElement } from 'react';
import { t } from '@reps/i18n';
import { afterDialogClosed, ConfirmDialog } from '../../../ui-kit/index.ts';

export function DiscardDialog(props: { open: boolean; onKeep(): void; onDiscard(): void }): ReactElement {
  return (
    <ConfirmDialog
      open={props.open}
      title={t('food.form.discard.title')}
      confirmLabel={t('food.form.discard')}
      cancelLabel={t('food.form.keepEditing')}
      tone="danger"
      onConfirm={() => {
        props.onKeep();
        // The confirmation steps back off its own history entry first, then the dialog under it closes.
        afterDialogClosed(props.onDiscard);
      }}
      onCancel={props.onKeep}
    />
  );
}
