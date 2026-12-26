// The trainer's client list (SCR-030 "Clienții mei", F-020, F-090; native). The accepted pairs where the signed-in account is
// the trainer, each with what the client shares now from the server-confirmed grants (D-322). Tapping one opens the client
// page. The database decides which pairs and which grants are readable (ADR-009, F-003).
import { consentData } from '@reps/domain-consent';
import { t } from '@reps/i18n';
import { AppText, BackControl, List, ListRow, OfflineBanner, Screen, useTheme } from '@reps/ui-native';
import { useRouter } from 'expo-router';
import { useCallback } from 'react';
import { View } from 'react-native';
import { useOnline } from '../../platform/network.ts';
import { clientHref } from '../routes.ts';
import { LoadingLine, useAccountGuard } from '../ui.tsx';
import { useLoad } from '../useLoad.ts';
import { clientLabel, sharedText } from './format.ts';
import { PullToRefresh } from '../PullToRefresh.tsx';
import { RetryBlock } from '../RetryBlock.tsx';

export function ClientsScreen() {
  const guard = useAccountGuard();
  const router = useRouter();
  const theme = useTheme();
  const online = useOnline();
  const read = useCallback(() => consentData.listMyConnections(), []);
  const [connections, reload, refresh] = useLoad(read);
  if ('redirect' in guard) return guard.redirect;

  const clients = connections.status === 'ready' ? connections.value.filter((c) => c.myPosition === 'trainer') : [];
  return (
    <Screen scroll refreshControl={<PullToRefresh onRefresh={refresh} />}>
      <BackControl label={t('action.back')} onPress={() => router.back()} />
      {online ? null : <OfflineBanner message={t('banner.offline')} />}
      <AppText accessibilityRole="header" variant="title">
        {t('conn.myClients')}
      </AppText>
      {connections.status === 'loading' ? <LoadingLine /> : null}
      {connections.status === 'error' ? <RetryBlock onRetry={reload} error={connections.error} /> : null}
      {connections.status === 'ready' && clients.length === 0 ? <AppText>{t('conn.noClients')}</AppText> : null}
      <View style={{ gap: theme.spacing.space2 }}>
        <List>
          {clients.map((c) => (
            <ListRow
              key={c.relationshipId}
              title={clientLabel(c)}
              subtitle={sharedText(c)}
              onPress={() => router.push(clientHref(c.relationshipId))}
            />
          ))}
        </List>
      </View>
    </Screen>
  );
}
