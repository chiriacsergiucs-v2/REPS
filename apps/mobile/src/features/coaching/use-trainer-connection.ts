// The pair as the trainer of it, read from the server (C-CO-12): any other answer is "not found" (D-424). The database
// decides what the account reads (ADR-009, BR-023); this hook only asks.
import { consentData, type Connection } from '@reps/domain-consent';
import type { Uuid } from '@reps/shared/ids';
import { useCallback, useEffect, useState } from 'react';
import { useReloadOnFocus } from '../ui.tsx';

export type TrainerConnection =
  | { status: 'loading' }
  | { status: 'ready'; value: Connection }
  | { status: 'missing' }
  | { status: 'error'; error: { readonly kind: string } };

export function useTrainerConnection(relationshipId: Uuid): [TrainerConnection, () => void] {
  const [state, setState] = useState<TrainerConnection>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    void consentData.getConnection({ relationshipId }).then((found) => {
      if (!live) return;
      if (found.ok)
        setState(
          found.value.myPosition === 'trainer' ? { status: 'ready', value: found.value } : { status: 'missing' },
        );
      else setState(found.error.kind === 'not_found' ? { status: 'missing' } : { status: 'error', error: found.error });
    });
    return () => {
      live = false;
    };
  }, [relationshipId, attempt]);
  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  // A revocation seen on focus removes the rows (BR-024).
  useReloadOnFocus(reload);
  return [state, reload];
}
