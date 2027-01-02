// The retry block of a failed read, shared by the consent screens.
import type { ReactElement } from 'react';
import { initialsOf } from '@reps/app-core/consent';
import { Icon, readFailureText, ReadError } from '../../../ui-kit/index.ts';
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

/** The initials of a person in a tinted circle, or the person icon without a name. Decorative: the name sits beside it. */
export function Avatar({ name, fresh = false }: { name: string | null; fresh?: boolean }): ReactElement {
  return (
    <span className={fresh ? 'b15-avatar b15-avatar--fresh' : 'b15-avatar'} aria-hidden="true">
      {initialsOf(name) ?? <Icon name="person" />}
    </span>
  );
}
