// CMP-222 Banner (Task 754): a notice inside a card or a screen section, for example "Ai atins ținta de proteine".
// Unlike StatusBanner (CMP-004, the app shell's offline or expired notice) it is local to its block, polite
// (role="status") and may carry one action and a dismiss button. The text says what happened; the tone only adds
// colour, never meaning of its own (WCAG 1.4.1).
import type { ReactElement } from 'react';
import { Button } from './Button.tsx';
import { Icon, type IconName } from './Icon.tsx';
import { KitStateView, READY, type KitState } from './KitState.tsx';

export interface BannerProps {
  tone: 'info' | 'warn' | 'ok' | 'error';
  text: string;
  action?: {
    label: string;
    onPress: () => void;
    variant?: 'text' | 'secondary';
    accessibleName?: string | undefined;
  };
  /** An error that must be announced at once: its text is role="alert" instead of the banner being role="status". */
  alert?: boolean;
  /** Both or neither: a dismiss button needs its translated name. */
  dismiss?: { label: string; onPress: () => void };
  state?: KitState;
  disabled?: boolean;
}

/** One shape per tone, so the tone never rests on colour alone (WCAG 1.4.1). */
const TONE_ICON: Record<BannerProps['tone'], IconName> = { info: 'info', warn: 'alert', ok: 'check', error: 'close' };

export function Banner({
  tone,
  text,
  action,
  dismiss,
  state = READY,
  disabled = false,
  alert = false,
}: BannerProps): ReactElement {
  return (
    <div
      className={['banner', `banner--${tone}`, disabled ? 'banner--disabled' : ''].filter(Boolean).join(' ')}
      role={alert ? undefined : 'status'}
      aria-disabled={disabled || undefined}
      aria-busy={state.kind === 'loading' || undefined}
    >
      {state.kind === 'ready' ? (
        <>
          <span className="banner__icon">
            <Icon name={TONE_ICON[tone]} />
          </span>
          <p className="banner__text" role={alert ? 'alert' : undefined}>
            {text}
          </p>
          <div className="banner__actions" inert={disabled || undefined}>
            {action ? (
              <Button
                variant={action.variant ?? 'text'}
                onPress={action.onPress}
                {...(action.accessibleName ? { accessibleName: action.accessibleName } : {})}
              >
                {action.label}
              </Button>
            ) : null}
            {dismiss ? (
              <Button variant="text" onPress={dismiss.onPress}>
                {dismiss.label}
              </Button>
            ) : null}
          </div>
        </>
      ) : (
        <KitStateView state={state} rows={1} />
      )}
    </div>
  );
}
