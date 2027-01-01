// Consent's screens, mounted by route id. Each case wraps its screen in a RouteGuard with its features. The shell gives
// them the account, the consent `data/`, ready hrefs built from the route constants (UI-D02) and, for SCR-040, the
// display name through identity (consent imports no other domain, domains.md › V1 TypeScript edges).
import { useCallback, useEffect, useState, type ReactElement } from 'react';
import {
  circleData,
  CircleScreen,
  FeedingEventScreen,
  ConnectionsScreen,
  InvitationEntry,
  InviteScreen,
  PendingInvitationsScreen,
  SharingOverviewScreen,
  sharingOverviewData,
  SharingScreen,
} from '../domains/consent/index.ts';
import { pendingKey, runWithPending } from '@reps/backend';
import { t } from '@reps/i18n';
import { tCircle } from '@reps/i18n/circle';
import { tS4 } from '@reps/i18n/screens-s4';
import { ReadError, useToast, type IconName } from '../ui-kit/index.ts';
import { BackButton, WithBack } from './BackButton.tsx';
import { RouteGuard } from './RouteGuard.tsx';
import { PATHS } from './routes.ts';
import { ASSIGNED_PATH, clientPath, PLANS_PATH, SHARING_OVERVIEW_PATH, TRAINER_HOME_PATH } from './routes-coaching.ts';
import { TEMPLATES_PATH, TEMPLATES_SENT_PATH } from './routes-food.ts';
import { href, useRouter } from './router.tsx';
import { useServices } from './services.tsx';
import { TaggedClients } from './tagged-clients.tsx';

/** `<origin><base>` of this app, for the invitation link (D-410). */
const appRoot = (): string => `${window.location.origin}${href('/').replace(/\/$/, '')}`;

function ConnectionsRoute(): ReactElement {
  const { data } = useServices();
  const rowsOf = (links: ReadonlyArray<{ to: string; label: string; icon: IconName; tone?: 'fresh' | 'accent' }>) =>
    links.map((link) => ({ ...link, to: href(link.to) }));
  // Conexiuni is opened from the account screen, so that is where "Înapoi" goes without a history.
  return (
    <WithBack parent={PATHS.account}>
      <ConnectionsScreen
        data={data.consent}
        hrefs={{
          haveCode: href(PATHS.invitation),
          invite: href('/conexiuni/invita'),
          pending: href('/conexiuni/invitatii'),
          sharing: (id) => href(`/conexiuni/antrenor/${encodeURIComponent(id)}`),
          overview: __FEATURE_F_021__ && __FEATURE_F_064__ ? href(SHARING_OVERVIEW_PATH) : null,
          trainerHome: __FEATURE_F_098__ && __FEATURE_F_090__ ? href(TRAINER_HOME_PATH) : null, // SCR-069 (Task 761)
          client: __FEATURE_F_090__ ? (id) => href(clientPath(id)) : null, // SCR-042 (WP-059)
        }}
        {...(__FEATURE_F_090__ ? { ClientsSlot: TaggedClients } : {})}
        links={rowsOf([
          ...(__FEATURE_F_011__ ? [{ to: PLANS_PATH, label: tS4('plans.link'), icon: 'notebook' as const }] : []),
          ...(__FEATURE_F_011__
            ? [{ to: ASSIGNED_PATH, label: tS4('assigned.link'), icon: 'dumbbell' as const, tone: 'fresh' as const }]
            : []),
          ...(__FEATURE_F_044__ && __FEATURE_F_099__
            ? [
                {
                  to: TEMPLATES_SENT_PATH,
                  label: tS4('templates.link'),
                  icon: 'utensils' as const,
                  tone: 'accent' as const,
                },
                { to: TEMPLATES_PATH, label: tS4('received.link'), icon: 'bowl' as const, tone: 'fresh' as const },
              ]
            : []),
          ...(__CARE_CIRCLE__
            ? [{ to: '/conexiuni/cerc', label: tCircle('circle.title'), icon: 'people' as const }]
            : []),
        ])}
      />
    </WithBack>
  );
}

function CircleRoute(): ReactElement | null {
  const { account } = useServices();
  if (!account) return null;
  return (
    <WithBack parent="/conexiuni">
      <CircleScreen
        data={circleData}
        accountId={account.id}
        circleHref={(id) => href(`/conexiuni/cerc/${encodeURIComponent(id)}`)}
      />
    </WithBack>
  );
}

function CircleEventsRoute({ circleId }: { circleId: string }): ReactElement | null {
  const { account, now } = useServices();
  const { navigate } = useRouter();
  if (!account) return null;
  return (
    <WithBack parent="/conexiuni/cerc">
      <FeedingEventScreen
        data={circleData}
        accountId={account.id}
        circleId={circleId}
        now={now}
        onLeft={() => navigate('/conexiuni/cerc', { replace: true })}
      />
    </WithBack>
  );
}

function InvitationRoute(): ReactElement | null {
  const { account, data } = useServices();
  const { navigate } = useRouter();
  const toast = useToast();
  const onSignInNeeded = useCallback(
    () => navigate(`${PATHS.signIn}?next=${encodeURIComponent(PATHS.invitation)}`, { replace: true }),
    [navigate],
  );
  const sharingHrefFor = useCallback(
    async (trainerEmail: string) => {
      const listed = await data.consent.listMyConnections();
      const found = listed.ok
        ? listed.value.find((c) => c.myPosition === 'client' && c.trainerEmail === trainerEmail)
        : undefined;
      return found ? href(`/conexiuni/antrenor/${encodeURIComponent(found.relationshipId)}`) : null;
    },
    [data.consent],
  );
  return (
    // Signed out, the screen is reached from a link and has no parent in the app.
    <div className="screen">
      {account ? <BackButton parent="/conexiuni" /> : null}
      <InvitationEntry
        data={data.consent}
        accountId={account?.id ?? null}
        onSignInNeeded={onSignInNeeded}
        onAccepted={() => navigate(PATHS.journal, { replace: true })}
        onDeclined={() => {
          // The toast belongs to SCR-010: it survives the one route change that follows (CMP-015, G-019).
          toast.show({ text: t('inv.declined'), tone: 'info' }, { afterNavigation: true });
          navigate(PATHS.journal, { replace: true });
        }}
        sharingHrefFor={sharingHrefFor}
        connectionsHref={href('/conexiuni')}
      />
    </div>
  );
}

function InviteRoute(): ReactElement | null {
  const { account, data } = useServices();
  const [savedName, setSavedName] = useState<string | null>(null);
  // A failed read keeps `savedName` unknown, so nothing is sent before it is known whether a name is needed.
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    void data.identity.getMyProfile().then((profile) => {
      if (!live) return;
      if (profile.ok) setSavedName(profile.value.displayName ?? '');
      setFailed(!profile.ok);
    });
    return () => {
      live = false;
    };
  }, [data.identity, attempt]);
  if (!account) return null;
  return (
    <WithBack parent="/conexiuni">
      {failed ? <ReadError text={t('error.generic')} onRetry={() => setAttempt((n) => n + 1)} /> : null}
      <InviteScreen
        data={data.consent}
        accountId={account.id}
        savedName={savedName}
        saveName={async (displayName) => {
          const input = { displayName };
          const saved = await runWithPending(pendingKey(account.id, 'identity_update_name'), input, (operationId) =>
            data.identity.updateDisplayName(input, { operationId, accountId: account.id }),
          );
          if (saved.ok) setSavedName(displayName);
          return saved.ok;
        }}
        appRoot={appRoot()}
        invitationPath={PATHS.invitation}
      />
    </WithBack>
  );
}

function PendingRoute(): ReactElement | null {
  const { account, data } = useServices();
  if (!account) return null;
  return (
    <WithBack parent="/conexiuni">
      <PendingInvitationsScreen
        data={data.consent}
        accountId={account.id}
        appRoot={appRoot()}
        invitationPath={PATHS.invitation}
        inviteHref={href('/conexiuni/invita')}
      />
    </WithBack>
  );
}

function SharingRoute({ relationshipId }: { relationshipId: string }): ReactElement | null {
  const { account, data } = useServices();
  if (!account) return null;
  return (
    <WithBack parent="/conexiuni">
      <SharingScreen data={data.consent} accountId={account.id} relationshipId={relationshipId} />
    </WithBack>
  );
}

/** The screen of a consent route id (WP-050, WP-058, WP-051, WP-052), or null. */
export function consentScreen(routeId: string, params: Record<string, string>): ReactElement | null {
  // Every consent route sits under F-020; a build without it drops this module's screens and paths (T-201).
  if (!__FEATURE_F_020__) return null;
  if (__CARE_CIRCLE__ && routeId === 'RT-90') {
    return (
      <RouteGuard auth="signedIn" features={['F-020']}>
        <CircleRoute />
      </RouteGuard>
    );
  }
  if (__CARE_CIRCLE__ && routeId === 'RT-91') {
    return (
      <RouteGuard auth="signedIn" features={['F-020']}>
        <CircleEventsRoute circleId={params.cercId ?? ''} />
      </RouteGuard>
    );
  }
  switch (routeId) {
    case 'RT-17':
      return (
        <RouteGuard auth="signedIn" features={['F-020']}>
          <ConnectionsRoute />
        </RouteGuard>
      );
    case 'RT-18':
      return (
        <RouteGuard auth="signedIn" features={['F-020', 'F-021']}>
          <SharingRoute relationshipId={params.relatieId ?? ''} />
        </RouteGuard>
      );
    case 'RT-151':
      return __FEATURE_F_021__ && __FEATURE_F_064__ ? (
        <RouteGuard auth="signedIn" features={['F-020', 'F-021', 'F-064']}>
          <WithBack parent="/conexiuni">
            <SharingOverviewScreen
              data={sharingOverviewData}
              sharingHref={(id) => href(`/conexiuni/antrenor/${encodeURIComponent(id)}`)}
            />
          </WithBack>
        </RouteGuard>
      ) : null;
    case 'RT-19':
      return (
        <RouteGuard auth="signedIn" features={['F-020']}>
          <InviteRoute />
        </RouteGuard>
      );
    case 'RT-20':
      return (
        <RouteGuard auth="signedIn" features={['F-020', 'F-067']}>
          <PendingRoute />
        </RouteGuard>
      );
    case 'RT-24':
      return (
        <RouteGuard auth="any" features={['F-020']}>
          <InvitationRoute />
        </RouteGuard>
      );
    default:
      return null;
  }
}
