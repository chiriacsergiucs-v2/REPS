// A failed read is said and can be tried again, never shown as nothing (QG-15).
import type { ReactElement } from 'react';
import { t } from '@reps/i18n';
import { Button, readFailureText } from '../../../ui-kit/index.ts';

export function ReadError({ error, onRetry }: { error: { readonly kind: string }; onRetry(): void }): ReactElement {
  return (
    <div>
      <p role="alert">{readFailureText(error)}</p>
      <Button variant="secondary" onPress={onRetry}>
        {t('action.retry')}
      </Button>
    </div>
  );
}
