// One read of a widget (F-098, AC-F098-06): loading, then the value or an error with "Încearcă din nou"; the other widgets
// stay usable. Shared by the client-home and trainer-home widget chunks.
import { useCallback, useEffect, useState, type ReactElement, type ReactNode } from 'react';
import { t } from '@reps/i18n';
import type { Result } from '@reps/shared/result';
import { LoadingState, readFailureText, type Load, ReadError, useRefocus } from '../../ui-kit/index.ts';
import { useOnlineStatus } from '../services.tsx';

/**
 * One read of a widget: loading, then the value or an error with "Încearcă din nou" (the others stay usable).
 * `clientData` marks a trainer's read of a client's journal, never shown from memory alone (ADR-011, BR-024): it is read
 * again on focus, a failed reread replaces it, and offline it leaves the screen.
 */
export function Loaded<T>({
  read,
  clientData = false,
  children,
}: {
  read: () => Promise<Result<T, { readonly kind: string }>>;
  clientData?: boolean;
  children: (value: T, reload: () => void) => ReactNode;
}): ReactElement {
  const [state, setState] = useState<Load<T>>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const online = useOnlineStatus();
  const offline = clientData && !online;
  // Offline drops the value, so it cannot come back before it is read again.
  if (offline && state.status !== 'loading') setState({ status: 'loading' });
  useEffect(() => {
    if (offline) return;
    let live = true;
    void read().then((result) => {
      if (live)
        setState(result.ok ? { status: 'ready', value: result.value } : { status: 'error', error: result.error });
    });
    return () => {
      live = false;
    };
    // The read closes over the services of this mount; a new attempt or a new connection is the only reason to read again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt, offline]);
  useRefocus(() => {
    if (clientData) setAttempt((n) => n + 1);
  });
  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  if (offline) return <p>{t('client.offline')}</p>;
  if (state.status === 'loading') return <LoadingState rows={2} />;
  if (state.status === 'error') {
    return <ReadError text={readFailureText(state.error)} onRetry={reload} />;
  }
  return <>{children(state.value, reload)}</>;
}
