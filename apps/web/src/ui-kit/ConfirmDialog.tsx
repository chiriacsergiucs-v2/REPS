// CMP-013 ConfirmDialog: an alertdialog whose initial focus is the safe (cancel) button; Escape cancels.
import { useId, useRef, type ReactElement } from 'react';
import { Dialog } from './Dialog.tsx';

export interface ConfirmDialogProps {
  open: boolean;
  title: string;
  body?: string;
  confirmLabel: string;
  cancelLabel: string;
  tone: 'danger' | 'neutral';
  /** Buttons one above the other, full width (Watercolor confirm drawing). Default: side by side. */
  stacked?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog(props: ConfirmDialogProps): ReactElement | null {
  const cancelRef = useRef<HTMLButtonElement>(null);
  const bodyId = useId();
  const buttons = (
    <>
      <button ref={cancelRef} type="button" className="btn btn--secondary" onClick={props.onCancel}>
        <span className="btn__label">{props.cancelLabel}</span>
      </button>
      <button
        type="button"
        className={props.tone === 'danger' ? 'btn btn--danger' : 'btn btn--primary'}
        onClick={props.onConfirm}
      >
        <span className="btn__label">{props.confirmLabel}</span>
      </button>
    </>
  );
  return (
    <Dialog
      open={props.open}
      title={props.title}
      onClose={props.onCancel}
      role="alertdialog"
      describedBy={props.body ? bodyId : undefined}
      hideClose
      initialFocus={cancelRef}
      footer={props.stacked ? <div className="dialog__stack">{buttons}</div> : buttons}
    >
      {props.body ? <p id={bodyId}>{props.body}</p> : null}
    </Dialog>
  );
}
