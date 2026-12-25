// CMP-019 EmptyState, CMP-020 LoadingState, CMP-025 DeniedState, CMP-029 StatusTag (the Reps design-system artifact).
import { useEffect, useRef, useState, type ReactElement, type ReactNode } from 'react';
import { t } from '@reps/i18n';
import { Icon, type IconName } from './Icon.tsx';

export function EmptyState({
  text,
  action,
  announced = false,
}: {
  text: string;
  action?: ReactNode;
  /** The answer to something the person just did: role="status". */
  announced?: boolean;
}): ReactElement {
  return (
    <div className="empty-state" role={announced ? 'status' : undefined}>
      <p className="empty-state__text">{text}</p>
      {action ?? null}
    </div>
  );
}

/**
 * Static skeleton blocks (no shimmer, §4) plus a visually hidden "Se încarcă…". The status region mounts empty and is
 * filled after, so a screen reader announces it; `delayMs` holds the content back so a short wait shows nothing.
 */
export function LoadingState({
  rows,
  label,
  delayMs = 0,
}: {
  rows: number;
  label?: string;
  delayMs?: number;
}): ReactElement {
  const [shown, setShown] = useState(delayMs === 0);
  const textRef = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (shown) return undefined;
    const timer = setTimeout(() => setShown(true), delayMs);
    return () => clearTimeout(timer);
  }, [shown, delayMs]);
  useEffect(() => {
    // Written to the DOM after the region is mounted: the change inside the region is what gets announced.
    if (shown && textRef.current) textRef.current.textContent = label ?? t('state.loading');
  }, [shown, label]);
  return (
    <div className="loading" role="status">
      <span ref={textRef} className="visually-hidden" />
      {shown ? Array.from({ length: rows }, (_, i) => <span key={i} className="skeleton" aria-hidden="true" />) : null}
    </div>
  );
}

/** Replaces protected content after a denial; never shows stale data (UI-D09). `backTo` is a ready href. */
export function DeniedState({ backTo }: { backTo: string }): ReactElement {
  return (
    <div className="denied" role="alert">
      <p>{t('error.denied')}</p>
      <a className="link" href={backTo}>
        <Icon name="chevron-left" />
        <span>{t('action.back')}</span>
      </a>
    </div>
  );
}

export interface StatusTagProps {
  tone: 'neutral' | 'info' | 'warn' | 'ok' | 'error';
  text: string;
  icon?: IconName;
}

/** Status is never colour alone (WCAG 1.4.1): the tag always carries its text. */
export function StatusTag({ tone, text, icon }: StatusTagProps): ReactElement {
  return (
    <span className={['tag', `tag--${tone}`].join(' ')}>
      {icon ? <Icon name={icon} /> : null}
      <span>{text}</span>
    </span>
  );
}
