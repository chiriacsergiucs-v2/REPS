// CMP-019 EmptyState, CMP-020 LoadingState, CMP-025 DeniedState, CMP-029 StatusTag (design-system.md §7, §9).
import type { ReactElement, ReactNode } from 'react';
import { t } from '../platform/i18n/index.ts';
import { Icon, type IconName } from './Icon.tsx';

export function EmptyState({ text, action }: { text: string; action?: ReactNode }): ReactElement {
  return (
    <div className="empty-state">
      <p className="empty-state__text">{text}</p>
      {action ?? null}
    </div>
  );
}

/** Static skeleton blocks (no shimmer, §4) plus a visually hidden "Se încarcă…". */
export function LoadingState({
  rows,
  label,
  variant = 'row',
}: {
  rows: number;
  label?: string;
  variant?: 'row' | 'title' | 'line';
}): ReactElement {
  return (
    <div className="loading" role="status">
      <span className="visually-hidden">{label ?? t('state.loading')}</span>
      {Array.from({ length: rows }, (_, i) => (
        <span key={i} className={variant === 'row' ? 'skeleton' : `skeleton skeleton--${variant}`} aria-hidden="true" />
      ))}
    </div>
  );
}

/** Replaces protected content after a denial; never shows stale data (UI-D09). `backTo` is a ready href. */
export function DeniedState({ backTo }: { backTo: string }): ReactElement {
  return (
    <div className="denied" role="alert">
      <p>{t('error.denied')}</p>
      <a className="link link--standalone" href={backTo}>
        <Icon name="chevron-left" />
        <span>{t('action.back')}</span>
      </a>
    </div>
  );
}

/** Error state with a retry slot (design-system.md §9): alert icon, soft error surface, announced as an alert. */
export function ErrorState({ text, onRetry }: { text?: string; onRetry?: () => void }): ReactElement {
  return (
    <div className="error-state" role="alert">
      <p className="error-state__text">
        <Icon name="alert" />
        <span>{text ?? t('error.generic')}</span>
      </p>
      {onRetry ? (
        <button type="button" className="btn btn--secondary" onClick={onRetry}>
          <span className="btn__label">{t('action.retry')}</span>
        </button>
      ) : null}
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
