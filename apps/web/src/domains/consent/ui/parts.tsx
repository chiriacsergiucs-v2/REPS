// Small pieces shared by the consent screens: the screen title (one h1 that names the document, the Ritm design-system artifact)
// and the retry block of a failed read.
import { useEffect, type ReactElement } from 'react';
import { t } from '../../../platform/i18n/index.ts';
import { Button } from '../../../ui-kit/index.ts';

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
  return (
    <div className="consent__error">
      <p role="alert">{text ?? t('error.generic')}</p>
      <Button variant="secondary" onPress={onRetry}>
        {t('action.retry')}
      </Button>
    </div>
  );
}
