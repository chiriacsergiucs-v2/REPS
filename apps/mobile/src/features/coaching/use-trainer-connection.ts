// The pair as the trainer of it, read from the server (C-CO-12): any other answer is "not found" (D-424). The database
// decides what the account reads (ADR-009, BR-023); this hook only asks.
import { consentData, type Connection } from '@reps/domain-consent';
import { parseUuid, type Uuid } from '@reps/shared/ids';
import { err } from '@reps/shared/result';
import { useCallback } from 'react';
import { useLoad } from '../useLoad.ts';

type TrainerConnection =
  | { status: 'loading' }
  | { status: 'ready'; value: Connection }
  | { status: 'missing' }
  | { status: 'error'; error: { readonly kind: string } };

export function useTrainerConnection(relationshipId: Uuid): [TrainerConnection, () => void] {
  // Reads again when the screen comes back into focus, so a revocation seen then removes the rows (BR-024).
  // A malformed deep-link id is not sent to the server: it reads as not found.
  const [load, reload] = useLoad(
    useCallback(
      async () =>
        parseUuid(relationshipId).ok
          ? consentData.getConnection({ relationshipId })
          : err({ kind: 'not_found' as const }),
      [relationshipId],
    ),
  );
  if (load.status === 'loading') return [load, reload];
  if (load.status === 'ready') {
    return [load.value.myPosition === 'trainer' ? load : { status: 'missing' }, reload];
  }
  return [load.error.kind === 'not_found' ? { status: 'missing' } : load, reload];
}
