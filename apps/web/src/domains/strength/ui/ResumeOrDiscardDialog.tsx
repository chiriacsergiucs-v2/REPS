// SCR-029 ResumeOrDiscard (screens.md): a draft already exists (C-ST-04 session_active, D-315). Kept apart from the other
// strength dialogs so the journal's start card does not pull them into the start chunk (D-481).
import type { ReactElement } from 'react';
import { t } from '@reps/i18n';
import { Button, Dialog, HeroImage } from '../../../ui-kit/index.ts';
import './strength.css';

export function ResumeOrDiscardDialog(props: {
  open: boolean;
  unconfirmed: boolean;
  onContinue: () => void;
  onDiscard: () => void;
  onClose: () => void;
}): ReactElement | null {
  const { open, unconfirmed, onContinue, onDiscard, onClose } = props;
  return (
    <Dialog
      title={t('resume.title')}
      open={open}
      onClose={onClose}
      media={<HeroImage art="antrenament-in-desfasurare" variant="thumb" />}
      footer={
        <div className="resume-actions">
          <Button variant="primary" onPress={onContinue}>
            {t('journal.resumeWorkout')}
          </Button>
          <Button
            variant="danger"
            onPress={onDiscard}
            {...(unconfirmed ? { blockedReason: t('active.unconfirmedNoDiscard') } : {})}
          >
            {t('active.discard')}
          </Button>
        </div>
      }
    >
      <p className="resume-dialog__body">{t('resume.body')}</p>
    </Dialog>
  );
}
