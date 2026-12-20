// One read of a widget (F-098, AC-F098-06): loading, then the value or an error with "Încearcă din nou"; the other widgets
// stay usable. Shared by the client-home and trainer-home widget chunks.
import { useCallback, useEffect, useState, type ReactElement, type ReactNode } from 'react';
import { t } from '@reps/i18n';
import type { Result } from '@reps/shared/result';
import { Button, LoadingState, readFailureText } from '../../ui-kit/index.ts';

type Load<T> =
  { status: 'loading' } | { status: 'error'; error: { readonly kind: string } } | { status: 'ready'; value: T };

/** One read of a widget: loading, then the value or an error with "Încearcă din nou" (the others stay usable). */
export function Loaded<T>({
  read,
  children,
}: {
  read: () => Promise<Result<T, { readonly kind: string }>>;
  children: (value: T, reload: () => void) => ReactNode;
}): ReactElement {
  const [state, setState] = useState<Load<T>>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    void read().then((result) => {
      if (live)
        setState(result.ok ? { status: 'ready', value: result.value } : { status: 'error', error: result.error });
    });
    return () => {
      live = false;
    };
    // The read closes over the services of this mount; a new attempt is the only reason to read again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt]);
  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  if (state.status === 'loading') return <LoadingState rows={2} />;
  if (state.status === 'error') {
    return (
      <div>
        <p role="alert">{readFailureText(state.error)}</p>
        <Button variant="secondary" onPress={reload}>
          {t('action.retry')}
        </Button>
      </div>
    );
  }
  return <>{children(state.value, reload)}</>;
}
