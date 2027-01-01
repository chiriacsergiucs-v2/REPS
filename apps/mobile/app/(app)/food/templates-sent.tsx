// RT-130 SCR-132 /food/templates-sent (F-044): the trainer's food templates; closed like the web route when its feature
// constants are off. The route reads the trainer's accepted clients: the food domain imports no consent (EN-1).
import { connectionLabel, consentData } from '@reps/domain-consent';
import type { AccountId } from '@reps/shared/ids';
import { err, ok } from '@reps/shared/result';
import { Redirect } from 'expo-router';
import { useCallback } from 'react';
import { FEATURE_F_020, FEATURE_F_044, FEATURE_F_099 } from '../../../src/features/feature-constants.ts';
import { TrainerTemplatesScreen, type Client } from '../../../src/features/food/TrainerTemplatesScreen.tsx';
import { useJournalContext } from '../../../src/features/journal-context.ts';
import { useLoad } from '../../../src/features/useLoad.ts';

function TemplatesSent({ accountId }: { accountId: AccountId }) {
  const readClients = useCallback(async () => {
    const found = await consentData.listMyConnections();
    if (!found.ok) return err(found.error);
    return ok(
      found.value
        .filter((c) => c.myPosition === 'trainer')
        .map((c): Client => ({ id: c.clientId, label: connectionLabel(c) })),
    );
  }, []);
  const [clients, reloadClients] = useLoad(readClients, { key: accountId });
  return <TrainerTemplatesScreen accountId={accountId} clients={clients} reloadClients={reloadClients} />;
}

export default function Route() {
  const { accountId } = useJournalContext();
  if (!(FEATURE_F_044 && FEATURE_F_020 && FEATURE_F_099)) return <Redirect href="/food" />;
  return accountId === null ? null : <TemplatesSent accountId={accountId} />;
}
