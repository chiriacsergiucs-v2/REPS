// The accepted clients of the signed-in trainer, for the screens that assign or send something to one (Tasks 1021, 1033).
import { useCallback } from 'react';
import type { AccountId } from '@reps/shared/ids';
import { err, ok } from '@reps/shared/result';
import { useLoad } from '../ui-kit/index.ts';
import { useServices } from './services.tsx';
import { clientLabel } from './trainer-shared.ts';

export function useClients() {
  const { data } = useServices();
  const read = useCallback(async () => {
    const found = await data.consent.listMyConnections();
    if (!found.ok) return err(found.error);
    return ok(
      found.value
        .filter((c) => c.myPosition === 'trainer')
        .map((c): { id: AccountId; label: string } => ({ id: c.clientId, label: clientLabel(c) })),
    );
  }, [data.consent]);
  return useLoad(read);
}
