// Small pieces shared by the consent screens: the screen title (one h1 that names the document, design-system.md §12)
// and the retry block of a failed read.
import { useEffect, type ReactElement } from 'react';
import { t } from '../../../platform/i18n/index.ts';
import { ErrorState } from '../../../ui-kit/index.ts';

export function Title({ children }: { children: string }): ReactElement {
  useEffect(() => {
    document.title = `${children} · ${t('shell.wordmark')}`;
  }, [children]);
  return (
    <h1 tabIndex={-1} className="screen__title">
      {children}
    </h1>
  );
}

export function RetryBlock({ onRetry, text }: { onRetry: () => void; text?: string }): ReactElement {
  return <ErrorState onRetry={onRetry} {...(text ? { text } : {})} />;
}
