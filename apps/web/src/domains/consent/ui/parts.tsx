// The retry block of a failed read, shared by the consent screens.
import type { ReactElement } from 'react';
import { readFailureText, ReadError } from '../../../ui-kit/index.ts';
import './consent.css';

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
  return <ReadError text={text ?? readFailureText(error)} onRetry={onRetry} />;
}
