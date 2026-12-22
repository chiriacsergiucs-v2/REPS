// The pair as the trainer of it, read from the server (C-CO-12): any other answer is "not found" (D-424). The database
// decides what the account reads (ADR-009, BR-023); this hook only asks.
import { consentData, type Connection } from '@reps/domain-consent';
import type { Uuid } from '@reps/shared/ids';
import { useCallback } from 'react';
import { useLoad } from '../useLoad.ts';

type TrainerConnection =
  | { status: 'loading' }
  | { status: 'ready'; value: Connection }
  | { status: 'missing' }
  | { status: 'error'; error: { readonly kind: string } };

export function useTrainerConnection(relationshipId: Uuid): [TrainerConnection, () => void] {
  // Reads again when the screen comes back into focus, so a revocation seen then removes the rows (BR-024).
  const [load, reload] = useLoad(useCallback(() => consentData.getConnection({ relationshipId }), [relationshipId]));
  if (load.status === 'loading') return [load, reload];
  if (load.status === 'ready') {
    return [load.value.myPosition === 'trainer' ? load : { status: 'missing' }, reload];
  }
  return [load.error.kind === 'not_found' ? { status: 'missing' } : load, reload];
}
