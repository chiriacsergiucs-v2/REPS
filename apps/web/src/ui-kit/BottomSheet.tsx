// CMP-221 BottomSheet (Task 754): a Dialog (CMP-012) anchored to the bottom of the screen, for add, configure and size
// pickers. It keeps the Dialog's Back, focus trap and focus return; on a wide screen it is a centred dialog.
import type { ReactElement, ReactNode } from 'react';
import { Dialog } from './Dialog.tsx';
import { KitStateView, READY, type KitState } from './KitState.tsx';

export interface BottomSheetProps {
  open: boolean;
  title: string;
  onClose: () => void;
  children?: ReactNode;
  footer?: ReactNode;
  state?: KitState;
  /** Blocks the sheet's content while a change is saved; the content stays visible. */
  disabled?: boolean;
  /** Unsaved input: closing asks first (CMP-012 `dirty`). */
  dirty?: boolean;
  onDiscardRequest?: () => void;
}

export function BottomSheet({
  open,
  title,
  onClose,
  children,
  footer,
  state = READY,
  disabled = false,
  dirty,
  onDiscardRequest,
}: BottomSheetProps): ReactElement | null {
  return (
    <Dialog
      title={title}
      open={open}
      onClose={onClose}
      footer={footer}
      {...(dirty === undefined ? {} : { dirty })}
      {...(onDiscardRequest ? { onDiscardRequest } : {})}
    >
      <div className="sheet" aria-busy={state.kind === 'loading' || undefined} inert={disabled || undefined}>
        {state.kind === 'ready' ? children : <KitStateView state={state} />}
      </div>
    </Dialog>
  );
}
