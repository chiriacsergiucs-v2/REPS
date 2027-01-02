// SCR-030 Connections (F-020, F-021, F-067 entry): "Antrenorii mei" always; "Clienții mei" once the account has a client
// relationship or a pending invitation; "Invită un client" for every account (D-318). The lists are what the database lets
// this account read (C-CO-07, C-CO-06); the device only splits them by position, which is how the shell decides between
// the athlete's and the trainer's view (there is no role flag). A trainer sees each client's status, "Partajează cu tine:
// …" (the client's journal opens with Task 709). After an acceptance the banner of SCR-010 shows here.
import { CATEGORIES, connectionLabel, consentData, type Connection } from '@reps/domain-consent';
import { t } from '@reps/i18n';
import { tWidgets } from '@reps/i18n/widgets';
import {
  AppText,
  BackBarContext,
  BackControl,
  Button,
  Card,
  HeroImage,
  Icon,
  IconListRow,
  List,
  OfflineBanner,
  Screen,
  TextButton,
  useTheme,
} from '@reps/ui-native';
import { useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useOnline } from '../../platform/network.ts';
import {
  ASSIGNED_HREF,
  CLIENTS_HREF,
  clientHref,
  foodRoutes,
  PLANS_HREF,
  SHARING_OVERVIEW_HREF,
  TRAINER_HOME_HREF,
} from '../routes.ts';
import { FEATURE_F_011, FEATURE_F_021, FEATURE_F_044, FEATURE_F_064, FEATURE_F_099 } from '../feature-constants.ts';
import { tS4 } from '@reps/i18n/screens-s4';
import { tS5 } from '@reps/i18n/screens-s5';
import { PullToRefresh } from '../PullToRefresh.tsx';
import { RetryBlock } from '../RetryBlock.tsx';
import { useLoad } from '../useLoad.ts';
import { categoryList, sharingSummary } from './format.ts';
import { useRefocus } from '../use-refocus.ts';
import { acceptedNote, dismissAccepted } from './held.ts';
import { LoadingLine } from '../ui.tsx';
import { Avatar } from './Avatar.tsx';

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

/** One person on a tinted tile: the initials, the name, a second line and the way to their screen. */
function PersonRow({
  name,
  title,
  detail,
  fresh = false,
  onPress,
}: {
  name: string | null;
  title: string;
  detail: string;
  fresh?: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[title, detail].join(', ')}
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: theme.spacing.space4,
        padding: theme.spacing.space4,
        borderRadius: theme.radius.lg,
        backgroundColor: theme.colors.surface100,
        opacity: pressed ? 0.6 : 1,
      })}
    >
      <Avatar name={name} fresh={fresh} />
      <View style={{ flex: 1, gap: theme.spacing.space1 }}>
        <AppText weight="700">{title}</AppText>
        <AppText size={14} color="muted">
          {detail}
        </AppText>
      </View>
      <Icon name="chevron-right" color={theme.colors.muted} />
    </Pressable>
  );
}

/** A section's title with its link at the end. */
function SectionHead({ title, link, onPress }: { title: string; link: string | null; onPress: () => void }) {
  const theme = useTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: theme.spacing.space2,
      }}
    >
      <AppText accessibilityRole="header" size={18}>
        {title}
      </AppText>
      {link ? <TextButton label={link} onPress={onPress} /> : null}
    </View>
  );
}

export function ConnectionsScreen() {
  const theme = useTheme();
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
      {/* Opened from the account screen, under the tab's top bar: only the arrow's text form, no second bar. */}
      <BackBarContext.Provider value={null}>
        <BackControl label={t('action.back')} onPress={() => router.navigate('/account')} />
      </BackBarContext.Provider>
      {online ? null : <OfflineBanner message={t('banner.offline')} />}
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.space4 }}>
          <View style={{ flex: 1, gap: theme.spacing.space2 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.space1 }}>
              <Icon name="people" color={theme.colors.brand} />
              <AppText variant="caption" color="brand" weight="600">
                {t('conn.badge')}
              </AppText>
            </View>
            <AppText variant="title">{t('conn.title')}</AppText>
            <AppText color="muted">{t('conn.intro')}</AppText>
          </View>
          <HeroImage art="conexiuni" variant="thumb" />
        </View>
      </Card>
      <ConnectedBanner onOpen={(id) => router.push(`/sharing/${id}`)} />
      <SectionHead
        title={t('conn.myTrainers')}
        link={FEATURE_F_021 && FEATURE_F_064 && trainers.length > 0 ? tS5('overview.open') : null}
        onPress={() => router.push(SHARING_OVERVIEW_HREF)}
      />
      <Card>
        {connections.status === 'loading' ? <LoadingLine /> : null}
        {connections.status === 'error' ? <RetryBlock onRetry={reloadConnections} error={connections.error} /> : null}
        {connections.status === 'ready' && trainers.length === 0 ? (
          <AppText color="muted">{t('conn.noTrainers')}</AppText>
        ) : null}
        {trainers.map((c) => (
          <PersonRow
            key={c.relationshipId}
            name={c.trainerName}
            title={nameOf(c.trainerName, c.trainerEmail)}
            detail={sharingSummary(c, 'client')}
            onPress={() => router.push(`/sharing/${c.relationshipId}`)}
          />
        ))}
        <Button icon="ticket" label={t('conn.haveCode')} onPress={() => router.push('/invitation-code')} />
        <List plain>
          {FEATURE_F_011 && showClients ? (
            <IconListRow
              key="plans"
              icon="notebook"
              label={tS4('plans.link')}
              onClick={() => router.push(PLANS_HREF)}
            />
          ) : null}
          {FEATURE_F_011 && trainers.length > 0 ? (
            <IconListRow
              key="assigned"
              icon="dumbbell"
              iconTone="fresh"
              label={tS4('assigned.link')}
              onClick={() => router.push(ASSIGNED_HREF)}
            />
          ) : null}
          {FEATURE_F_044 && FEATURE_F_099 && showClients ? (
            <IconListRow
              key="templates"
              icon="utensils"
              iconTone="accent"
              label={tS4('templates.link')}
              onClick={foodRoutes.templatesSent}
            />
          ) : null}
        </List>
      </Card>
      {showClients ? (
        <SectionHead
          title={t('conn.myClients')}
          link={tWidgets('conn.trainerHome')}
          onPress={() => router.push(TRAINER_HOME_HREF)}
        />
      ) : null}
      <Card>
        {showClients && clients.length === 0 ? <AppText color="muted">{t('conn.noClients')}</AppText> : null}
        {clients.map((c, index) => (
          <PersonRow
            key={c.relationshipId}
            name={c.clientLabel ?? c.clientName}
            title={connectionLabel(c)}
            detail={[c.clientEmail, sharingSummary(c, 'trainer')].join(' · ')}
            fresh={index % 2 === 1}
            onPress={() => router.push(clientHref(c.relationshipId))}
          />
        ))}
        {showClients ? (
          <List plain>
            <IconListRow icon="people" label={t('conn.myClients')} onClick={() => router.push(CLIENTS_HREF)} />
          </List>
        ) : null}
        <Button icon="plus" label={t('conn.invite')} onPress={() => router.push('/invite')} />
        {pending.status === 'error' ? <RetryBlock onRetry={reloadPending} error={pending.error} /> : null}
        {pendingCount > 0 ? (
          <List plain>
            <IconListRow
              icon="clock"
              label={t('conn.pending', { n: String(pendingCount) })}
              onClick={() => router.push('/pending')}
            />
          </List>
        ) : null}
      </Card>
    </Screen>
  );
}
