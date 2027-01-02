// SCR-010, the trainer-access line (web: apps/web/src/app/routes/TrainerAccess.tsx): who can read the journal now, with
// the way to change it. Only server-confirmed shares; nothing while reading, on a failed read or with no share.
import { consentData, sharedCategories } from '@reps/domain-consent';
import { tS5 } from '@reps/i18n/screens-s5';
import { Card, IconListRow } from '@reps/ui-native';
import { useRouter } from 'expo-router';
import { useCallback } from 'react';
import { useLoad } from '../useLoad.ts';
import { useRefocus } from '../use-refocus.ts';

export function TrainerAccess() {
  const router = useRouter();
  const [connections, reload] = useLoad(useCallback(() => consentData.listMyConnections(), []));
  // A share changed on a pushed screen shows on the way back.
  useRefocus(reload);
  if (connections.status !== 'ready') return null;
  const shared = connections.value.filter((c) => c.myPosition === 'client' && sharedCategories(c.grants).length > 0);
  if (shared.length === 0) return null;
  return (
    <Card>
      {shared.map((c) => (
        <IconListRow
          key={c.relationshipId}
          icon="shield"
          iconTone="accent"
          label={tS5('overview.access', { trainer: c.trainerName ?? c.trainerEmail })}
          detail={tS5('overview.manage')}
          onClick={() => router.push(`/sharing/${c.relationshipId}`)}
        />
      ))}
    </Card>
  );
}
