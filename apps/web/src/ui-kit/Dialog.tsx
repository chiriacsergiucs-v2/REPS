// CMP-012 Dialog (the Reps design-system artifact; navigation.md §7). Native modal <dialog>; a full-screen sheet below 600 px.
// Opening pushes one history entry and the system Back closes the dialog (UI-D04); focus is trapped inside and
// returns to the opener on close. A dirty dialog asks before closing (its own question, or the caller's through
// onDiscardRequest) and before a reload or a closed tab.
import { useEffect, useId, useRef, useState, type ReactElement, type ReactNode, type RefObject } from 'react';
import { t } from '@reps/i18n';
import { Icon } from './Icon.tsx';

export interface DialogProps {
  title: string;
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  initialFocus?: RefObject<HTMLElement | null>;
  dirty?: boolean;
  onDiscardRequest?: () => void;
  /** 'alertdialog' for confirmations (CMP-013). */
  role?: 'dialog' | 'alertdialog';
  /** Id of the text that says what is asked, read out with the title of an alertdialog. */
  describedBy?: string | undefined;
  /** A decorative painting above the title. */
  media?: ReactNode;
  /** Hides the "Închide" button (confirmations close through their own buttons). */
  hideClose?: boolean;
}

const FOCUSABLE = 'a[href], button, input, select, summary, textarea, [tabindex]:not([tabindex="-1"])';
const HISTORY_MARK = 'repsDialog';

/** How many dialogs the current history entry holds: 0 for an entry that is no dialog's. */
const markedDepth = (): number => {
  const mark = (window.history.state as Record<string, unknown> | null)?.[HISTORY_MARK];
  return typeof mark === 'number' ? mark : 0;
};
const pushMark = (depth: number) =>
  window.history.pushState({ ...(window.history.state as object | null), [HISTORY_MARK]: depth }, '');

/** A confirmation is rendered inside the dialog it asks about; its keys and cancel are not that dialog's. */
const fromNested = (event: { target: EventTarget; currentTarget: HTMLDialogElement }) =>
  (event.target as Element).closest('dialog') !== event.currentTarget;

export function Dialog(props: DialogProps): ReactElement | null {
  const { title, open, children, footer, role = 'dialog', hideClose = false } = props;
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const latest = useRef(props);
  // Set while the step back over this dialog's entry is scheduled but not taken (see the effect's cleanup).
  const backDue = useRef(false);
  // The built-in discard question of a dirty dialog whose caller brings none.
  const [asking, setAsking] = useState(false);
  useEffect(() => {
    if (!open || !props.dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [open, props.dirty]);
  useEffect(() => {
    latest.current = props;
  });

  const requestClose = () => {
    const p = latest.current;
    if (!p.dirty) p.onClose();
    else if (p.onDiscardRequest) p.onDiscardRequest();
    else setAsking(true);
  };

  useEffect(() => {
    const dialog = ref.current;
    if (!open || !dialog) return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
    const target = latest.current.initialFocus?.current ?? dialog.querySelector<HTMLElement>(FOCUSABLE) ?? dialog;
    target.focus();

    // An effect run again at once (React StrictMode) finds its entry still there and keeps it.
    const reused = backDue.current && markedDepth() > 0;
    backDue.current = false;
    const depth = reused ? markedDepth() : markedDepth() + 1;
    if (!reused) pushMark(depth);
    let poppedByBack = false;
    const onPop = () => {
      // Landing on this dialog's own entry or a higher one means a dialog opened above this one has just closed (a
      // confirmation over a dirty dialog); only a step below its entry is this dialog's Back (G-051).
      if (markedDepth() >= depth) return;
      // A dirty dialog stays open, so it takes its entry back before asking; the next Back asks again.
      if (latest.current.dirty) {
        pushMark(depth);
      } else poppedByBack = true;
      requestClose();
    };
    window.addEventListener('popstate', onPop);
    return () => {
      window.removeEventListener('popstate', onPop);
      // In a microtask: a step back taken now would land after a re-run effect pushed again, and close it.
      if (!poppedByBack && markedDepth() >= depth) {
        backDue.current = true;
        queueMicrotask(() => {
          if (!backDue.current) return;
          backDue.current = false;
          if (markedDepth() >= depth) window.history.back();
        });
      }
      if (typeof dialog.close === 'function' && dialog.open) dialog.close();
      dialog.removeAttribute('open');
      opener?.focus();
    };
    // requestClose reads the latest props through a ref; the effect runs once per opening.
  }, [open]);

  if (!open) return null;
  return (
    <dialog
      ref={ref}
      className="dialog"
      role={role === 'alertdialog' ? 'alertdialog' : undefined}
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={props.describedBy}
      onCancel={(event) => {
        if (fromNested(event)) return;
        event.preventDefault();
        requestClose();
      }}
      onKeyDown={(event) => {
        if (fromNested(event)) return;
        if (event.key === 'Escape') {
          event.preventDefault();
          requestClose();
          return;
        }
        if (event.key !== 'Tab') return;
        const items = [...event.currentTarget.querySelectorAll<HTMLElement>(FOCUSABLE)];
        const first = items[0];
        const last = items[items.length - 1];
        if (!first || !last) return;
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }}
    >
      {props.media}
      <div className="dialog__head">
        <h2 id={titleId} className="dialog__title" tabIndex={-1}>
          {title}
        </h2>
        {hideClose ? null : (
          <button type="button" className="btn btn--text dialog__close" onClick={requestClose}>
            <Icon name="close" />
            <span className="btn__label">{t('action.close')}</span>
          </button>
        )}
      </div>
      <div className="dialog__body">{children}</div>
      {footer ? <div className="dialog__footer">{footer}</div> : null}
      {asking ? (
        <DiscardConfirm
          open
          onKeep={() => setAsking(false)}
          onDiscard={() => {
            setAsking(false);
            afterDialogClosed(() => latest.current.onClose());
          }}
        />
      ) : null}
    </dialog>
  );
}

/** "Renunți la modificări?": asked before unsaved input is dropped; the safe button has the focus. */
export function DiscardConfirm(props: {
  open: boolean;
  onKeep: () => void;
  onDiscard: () => void;
}): ReactElement | null {
  const keepRef = useRef<HTMLButtonElement>(null);
  return (
    <Dialog
      open={props.open}
      title={t('dialog.discard.title')}
      onClose={props.onKeep}
      role="alertdialog"
      hideClose
      initialFocus={keepRef}
      footer={
        <>
          <button type="button" className="btn btn--danger" onClick={props.onDiscard}>
            <span className="btn__label">{t('dialog.discard.confirm')}</span>
          </button>
          <button ref={keepRef} type="button" className="btn btn--secondary" onClick={props.onKeep}>
            <span className="btn__label">{t('dialog.discard.keep')}</span>
          </button>
        </>
      }
    >
      {null}
    </Dialog>
  );
}

/**
 * Runs `next` once the closing dialog has taken back its history entry (CMP-012 pushes one entry while open and goes
 * back on close), so a navigation from a dialog button is not undone by that back step.
 */
export function afterDialogClosed(next: () => void): void {
  const once = () => {
    window.removeEventListener('popstate', once);
    next();
  };
  window.addEventListener('popstate', once);
}
