// Small pieces shared by the consent screens: the screen title (one h1 that names the document, the Reps design-system artifact)
// and the retry block of a failed read.
import { useEffect, type ReactElement } from 'react';
import { t } from '@reps/i18n';
import { Button, readFailureText } from '../../../ui-kit/index.ts';
import './consent.css';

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

/** `error` is the failed read's value: a cut read shows its own message (Task 783); `text` overrides both. */
export function RetryBlock({
  onRetry,
  text,
  error,
}: {
  onRetry: () => void;
  text?: string;
  error?: { kind: string };
}): ReactElement {
  return (
    <div className="consent__error">
      <p role="alert">{text ?? readFailureText(error)}</p>
      <Button variant="secondary" onPress={onRetry}>
        {t('action.retry')}
      </Button>
    </div>
  );
}
