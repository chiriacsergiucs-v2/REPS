// SCR-030 Connections (F-020, F-021, F-067 entry): "Antrenorii mei" always; "Clienții mei" once the account has a client
// relationship or a pending invitation; "Invită un client" for every account (D-318). The lists are what the database lets
// this account read (C-CO-07, C-CO-06); the device only splits them by position, which is how the shell decides between
// the athlete's and the trainer's view (there is no role flag). A trainer sees each client's status, "Partajează cu tine:
// …" (the client's journal opens with Task 709). After an acceptance the banner of SCR-010 shows here.
import { CATEGORIES, connectionLabel, consentData, type Connection } from '@reps/domain-consent';
import { t } from '@reps/i18n';
import { tWidgets } from '@reps/i18n/widgets';
import { AppText, Button, OfflineBanner, Screen, useTheme, Card, HeroImage, IconListRow } from '@reps/ui-native';
import { useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { useOnline } from '../../platform/network.ts';
import {
  ASSIGNED_HREF,
  CLIENTS_HREF,
  clientHref,
  PLANS_HREF,
  SHARING_OVERVIEW_HREF,
  TRAINER_HOME_HREF,
} from '../routes.ts';
import { FEATURE_F_011, FEATURE_F_021, FEATURE_F_064 } from '../feature-constants.ts';
import { tS4 } from '@reps/i18n/screens-s4';
import { tS5 } from '@reps/i18n/screens-s5';
import { PullToRefresh } from '../PullToRefresh.tsx';
import { RetryBlock } from '../RetryBlock.tsx';
import { useLoad } from '../useLoad.ts';
import { categoryList, sharingSummary } from './format.ts';
import { useRefocus } from '../use-refocus.ts';
import { acceptedNote, dismissAccepted } from './held.ts';
import { LoadingLine } from '../ui.tsx';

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
      <IconListRow
        icon="check"
        label={t('journal.connected', { trainer: note.trainer, categories: categoryList(shared) })}
        onClick={() => onOpen(note.relationshipId)}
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
      <HeroImage art="conexiuni" variant="thumb" />
      <AppText variant="title">{t('conn.title')}</AppText>
      <ConnectedBanner onOpen={(id) => router.push(`/sharing/${id}`)} />
      <Card title={t('conn.myTrainers')}>
        {connections.status === 'loading' ? <LoadingLine /> : null}
        {connections.status === 'error' ? <RetryBlock onRetry={reloadConnections} error={connections.error} /> : null}
        {connections.status === 'ready' && trainers.length === 0 ? (
          <AppText color="muted">{t('conn.noTrainers')}</AppText>
        ) : null}
        {trainers.map((c) => (
          <IconListRow
            key={c.relationshipId}
            icon="person"
            label={nameOf(c.trainerName, c.trainerEmail)}
            detail={sharingSummary(c, 'client')}
            onClick={() => router.push(`/sharing/${c.relationshipId}`)}
          />
        ))}
        <IconListRow icon="plus" label={t('conn.haveCode')} onClick={() => router.push('/invitation-code')} />
      </Card>
      {FEATURE_F_021 && FEATURE_F_064 && trainers.length > 0 ? (
        <Card>
          <IconListRow icon="shield" label={tS5('overview.title')} onClick={() => router.push(SHARING_OVERVIEW_HREF)} />
        </Card>
      ) : null}
      {FEATURE_F_011 && trainers.length > 0 ? (
        <Card>
          <IconListRow icon="dumbbell" label={tS4('assigned.link')} onClick={() => router.push(ASSIGNED_HREF)} />
        </Card>
      ) : null}
      {showClients ? (
        <>
          <Card>
            <IconListRow icon="people" label={t('conn.myClients')} onClick={() => router.push(CLIENTS_HREF)} />
            <IconListRow
              icon="chart"
              label={tWidgets('conn.trainerHome')}
              onClick={() => router.push(TRAINER_HOME_HREF)}
            />
          </Card>
          {FEATURE_F_011 ? (
            <Card>
              <IconListRow icon="notebook" label={tS4('plans.link')} onClick={() => router.push(PLANS_HREF)} />
            </Card>
          ) : null}
          {clients.length === 0 ? <AppText color="muted">{t('conn.noClients')}</AppText> : null}
          {clients.length > 0 ? (
            <Card>
              {clients.map((c) => (
                <IconListRow
                  key={c.relationshipId}
                  icon="person"
                  label={connectionLabel(c)}
                  detail={[c.clientEmail, sharingSummary(c, 'trainer')].join(' · ')}
                  onClick={() => router.push(clientHref(c.relationshipId))}
                />
              ))}
            </Card>
          ) : null}
        </>
      ) : null}
      {pending.status === 'error' ? <RetryBlock onRetry={reloadPending} error={pending.error} /> : null}
      <Button label={t('conn.invite')} onPress={() => router.push('/invite')} />
      {pendingCount > 0 ? (
        <Card>
          <IconListRow
            icon="clock"
            label={t('conn.pending', { n: String(pendingCount) })}
            onClick={() => router.push('/pending')}
          />
        </Card>
      ) : null}
    </Screen>
  );
}
