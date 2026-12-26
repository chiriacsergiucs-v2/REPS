// SCR-030 Connections (F-020, F-021, F-067 entry): "Antrenorii mei" always; "Clienții mei" once the account has a client
// relationship or a pending invitation; "Invită un client" for every account (D-318). The lists are what the database lets
// this account read (C-CO-07, C-CO-06); the device only splits them by position, which is how the shell decides between
// the athlete's and the trainer's view (there is no role flag). A trainer sees each client's status, "Partajează cu tine:
// …" (the client's journal opens with Task 709). After an acceptance the banner of SCR-010 shows here.
import { CATEGORIES, connectionLabel, consentData, type Connection } from '@reps/domain-consent';
import { t } from '@reps/i18n';
import { tWidgets } from '@reps/i18n/widgets';
import { AppText, Button, List, ListRow, OfflineBanner, Screen, useTheme } from '@reps/ui-native';
import { useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { useOnline } from '../../platform/network.ts';
import { CLIENTS_HREF, clientHref, TRAINER_HOME_HREF } from '../routes.ts';
import { PullToRefresh } from '../PullToRefresh.tsx';
import { RetryBlock } from '../RetryBlock.tsx';
import { useLoad } from '../useLoad.ts';
import { categoryList, sharingSummary } from './format.ts';
import { useRefocus } from '../use-refocus.ts';
import { acceptedNote, dismissAccepted } from './held.ts';
import { LoadingLine, Section } from '../ui.tsx';

const nameOf = (name: string | null, email: string) => name ?? email;

function ConnectedBanner({ onOpen }: { onOpen: (relationshipId: string) => void }) {
  const theme = useTheme();
  const [note, setNote] = useState(acceptedNote);
  // The tab is already mounted when an invitation is accepted on a pushed screen: read the note again (Task 779).
  useRefocus(() => setNote(acceptedNote()));
  if (!note) return null;
  const shared = CATEGORIES.filter((c) => note[c] === 'shared');
  return (
    <View style={{ gap: theme.spacing.space2 }}>
      <ListRow
        title={t('journal.connected', { trainer: note.trainer, categories: categoryList(shared) })}
        onPress={() => onOpen(note.relationshipId)}
      />
      <Button
        label={t('action.close')}
        variant="secondary"
        onPress={() => {
          dismissAccepted();
          setNote(null);
        }}
      />
    </View>
  );
}

export function ConnectionsScreen() {
  const router = useRouter();
  const online = useOnline();
  const [connections, reloadConnections, refreshConnections] = useLoad(
    useCallback(() => consentData.listMyConnections(), []),
  );
  const [pending, reloadPending, refreshPending] = useLoad(useCallback(() => consentData.listPendingInvitations(), []));

  const trainers: Connection[] =
    connections.status === 'ready' ? connections.value.filter((c) => c.myPosition === 'client') : [];
  const clients: Connection[] =
    connections.status === 'ready' ? connections.value.filter((c) => c.myPosition === 'trainer') : [];
  const pendingCount = pending.status === 'ready' ? pending.value.length : 0;
  const showClients = clients.length > 0 || pendingCount > 0;

  return (
    <Screen
      scroll
      refreshControl={<PullToRefresh onRefresh={() => Promise.all([refreshConnections(), refreshPending()])} />}
    >
      {online ? null : <OfflineBanner message={t('banner.offline')} />}
      <AppText variant="title">{t('conn.title')}</AppText>
      <ConnectedBanner onOpen={(id) => router.push(`/sharing/${id}`)} />
      <Section title={t('conn.myTrainers')}>
        {connections.status === 'loading' ? <LoadingLine /> : null}
        {connections.status === 'error' ? <RetryBlock onRetry={reloadConnections} error={connections.error} /> : null}
        {connections.status === 'ready' && trainers.length === 0 ? (
          <AppText color="muted">{t('conn.noTrainers')}</AppText>
        ) : null}
        <List>
          {trainers.map((c) => (
            <ListRow
              key={c.relationshipId}
              title={nameOf(c.trainerName, c.trainerEmail)}
              subtitle={sharingSummary(c, 'client')}
              onPress={() => router.push(`/sharing/${c.relationshipId}`)}
            />
          ))}
        </List>
      </Section>
      <Button label={t('conn.haveCode')} variant="secondary" onPress={() => router.push('/invitation-code')} />
      {showClients ? (
        <>
          <List>
            <ListRow title={t('conn.myClients')} onPress={() => router.push(CLIENTS_HREF)} />
            <ListRow title={tWidgets('conn.trainerHome')} onPress={() => router.push(TRAINER_HOME_HREF)} />
          </List>
          {clients.length === 0 ? <AppText color="muted">{t('conn.noClients')}</AppText> : null}
          <List>
            {clients.map((c) => (
              <ListRow
                key={c.relationshipId}
                title={connectionLabel(c)}
                subtitle={[c.clientEmail, sharingSummary(c, 'trainer')].join(' · ')}
                onPress={() => router.push(clientHref(c.relationshipId))}
              />
            ))}
          </List>
        </>
      ) : null}
      {pending.status === 'error' ? <RetryBlock onRetry={reloadPending} error={pending.error} /> : null}
      <Button label={t('conn.invite')} variant="secondary" onPress={() => router.push('/invite')} />
      {pendingCount > 0 ? (
        <ListRow title={t('conn.pending', { n: String(pendingCount) })} onPress={() => router.push('/pending')} />
      ) : null}
    </Screen>
  );
}
