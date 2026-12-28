// CMP-010 Button (the Reps design-system artifact). Native `disabled` is never used (RV3-024): busy and blocked buttons stay
// focusable with aria-busy / aria-disabled, and the handler ignores presses.
import { useId, type ReactElement, type ReactNode, type Ref } from 'react';
import { Icon, type IconName } from './Icon.tsx';

export interface ButtonProps {
  variant: 'primary' | 'secondary' | 'text' | 'danger';
  /** Already translated text. */
  children: ReactNode;
  onPress?: () => void;
  type?: 'button' | 'submit';
  /** The id of the form a submit button outside it belongs to (a dialog footer). */
  form?: string;
  /** Sets aria-busy, shows a spinner and blocks repeat presses. */
  busy?: boolean;
  /** When set: aria-disabled, onPress is not called, onBlockedPress fires; the reason is shown next to the button. */
  blockedReason?: string;
  onBlockedPress?: () => void;
  /** Sets aria-disabled and ignores presses, for a control that waits on work shown elsewhere. */
  locked?: boolean;
  icon?: IconName;
  /** A toggle's state (aria-pressed). */
  pressed?: boolean;
  /** The accessible name, only where several buttons share the visible text: it starts with that text. */
  accessibleName?: string;
  buttonRef?: Ref<HTMLButtonElement>;
}

export function Button({
  variant,
  children,
  onPress,
  type = 'button',
  form,
  busy = false,
  blockedReason,
  onBlockedPress,
  locked = false,
  icon,
  pressed,
  accessibleName,
  buttonRef,
}: ButtonProps): ReactElement {
  const reasonId = useId();
  const blocked = blockedReason !== undefined;
  const className = ['btn', `btn--${variant}`].join(' ');
  return (
    <span className="btn-wrap">
      <button
        ref={buttonRef}
        type={type}
        form={form}
        aria-pressed={pressed}
        aria-label={accessibleName}
        className={className}
        aria-busy={busy || undefined}
        aria-disabled={busy || blocked || locked || undefined}
        aria-describedby={blocked ? reasonId : undefined}
        onClick={(event) => {
          if (busy || blocked || locked) {
            event.preventDefault();
            if (!busy && !locked && blocked) onBlockedPress?.();
            return;
          }
          onPress?.();
        }}
      >
        {busy ? <span className="spinner" aria-hidden="true" /> : icon ? <Icon name={icon} /> : null}
        <span className="btn__label">{children}</span>
      </button>
      {blocked ? (
        <span id={reasonId} className="btn__reason">
          {blockedReason}
        </span>
      ) : null}
    </span>
  );
}
