// Identity's screens in the shell: SCR-001 sign-in, SCR-002 account and SCR-057 health consent. In the start chunk;
// production.tsx hands them to App (parts.tsx).
import { Suspense, useState, type ReactElement } from 'react';
import {
  AccentSection,
  AccountScreen,
  ConsentScreen,
  SignInScreen,
  type AccountLink,
  type Session,
} from '../domains/identity/index.ts';
import { config } from '../platform/config.ts';
import { WithBack } from './BackButton.tsx';
import { useHealthConsent } from './HealthConsent.tsx';
import { useParts } from './parts.tsx';
import { PATHS, safeNext } from './routes.ts';
import { BODY_PATHS } from './routes-body.ts';
import { COMMUNITY_PATHS } from './routes-community.ts';
import { DISCOVERY_PATHS } from './routes-discovery.ts';
import { HEALTH_PATHS } from './routes-health.ts';
import { SETTINGS_PATHS } from './routes-settings.ts';
import { SOCIAL_PATHS } from './routes-social.ts';
import { href, useRouter } from './router.tsx';
import { useServices } from './services.tsx';

/** RT-02 SCR-001: after sign-in, open `next` when it is a same-origin path (navigation.md §8), else the journal. */
export function SignInRoute(): ReactElement {
  const { data, signedIn } = useServices();
  const { search, navigate } = useRouter();
  const next = safeNext(new URLSearchParams(search).get('next'));
  const haveCodeHref = __FEATURE_F_020__ ? href(`${PATHS.signIn}?next=${encodeURIComponent(PATHS.invitation)}`) : null;
  const onSignedIn = (session: Session) => {
    // One update: the route changes and the account is set together, so no guard sees one without the other.
    navigate(next ?? PATHS.journal, { replace: true });
    signedIn(session);
  };
  return (
    <SignInScreen
      identity={data.identity}
      invitationContext={next === PATHS.invitation}
      haveCodeHref={haveCodeHref}
      privacyHref={href(PATHS.privacy)}
      onSignedIn={onSignedIn}
    />
  );
}

/**
 * SCR-002 rows: the import (F-023) and export (F-060) entries of the enabled features (ADR-015), then the privacy
 * notice (SCR-058, LEG-04) and About (SCR-059, ADR-027).
 */
const ACCOUNT_LINKS: ReadonlyArray<AccountLink> = [
  ...(__FEATURE_F_020__ ? [{ to: href('/conexiuni'), labelKey: 'nav.connections', group: 'social' } as const] : []),
  ...(__FEATURE_F_023__ ? [{ to: href('/cont/import'), labelKey: 'account.import', group: 'data' } as const] : []),
  ...(__FEATURE_F_060__ ? [{ to: href('/cont/export'), labelKey: 'account.export', group: 'data' } as const] : []),
  ...(__FEATURE_F_126__
    ? [{ to: href('/cont/activitati'), labelKey: 'activitySource.accountLink', group: 'data' } as const]
    : []),
  ...(__FEATURE_F_139__
    ? [{ to: href(SOCIAL_PATHS.friends), labelKey: 'account.social', group: 'social' } as const]
    : []),
  ...(__FEATURE_F_076__
    ? [{ to: href(DISCOVERY_PATHS.editor), labelKey: 'account.trainerProfile', group: 'social' } as const]
    : []),
  ...(__COMMUNITY__
    ? [{ to: href(COMMUNITY_PATHS.feed), labelKey: 'account.community', group: 'social' } as const]
    : []),
  ...(__FEATURE_F_076__ && __FEATURE_F_077__
    ? [{ to: href(DISCOVERY_PATHS.search), labelKey: 'account.trainerSearch', group: 'social' } as const]
    : []),
  ...(__FEATURE_F_076__ && __FEATURE_F_078__
    ? [{ to: href(DISCOVERY_PATHS.inquiries), labelKey: 'account.inquiries', group: 'social' } as const]
    : []),
  ...(__FEATURE_F_141__
    ? [{ to: href(BODY_PATHS.measurements), labelKey: 'account.body', group: 'health' } as const]
    : []),
  ...(__FEATURE_F_140__ ? [{ to: href(HEALTH_PATHS.cycle), labelKey: 'account.cycle', group: 'health' } as const] : []),
  ...(__FEATURE_F_009__
    ? [{ to: href(SETTINGS_PATHS.notifications), labelKey: 'account.notifications', group: 'settings' } as const]
    : []),
  ...(__FEATURE_F_009__ && __FEATURE_F_040__
    ? [{ to: href(SETTINGS_PATHS.reminders), labelKey: 'account.reminders', group: 'settings' } as const]
    : []),
  { to: href(PATHS.privacy), labelKey: 'legal.privacyLink', group: 'about' },
  { to: href(PATHS.about), labelKey: 'legal.aboutLink', group: 'about' },
];

/**
 * RT-03 SCR-002. Sign-out drops the held invitation secret (UI-D25, a session hook); with a workout draft on the device it first warns
 * that the draft stays here (UIAC-SCR002-02); the draft is never removed (F-001 E2).
 */
export function AccountRoute(): ReactElement {
  const { account, data, signOut } = useServices();
  const { navigate } = useRouter();
  const { view, set, refresh } = useHealthConsent();
  const { DeleteFoodData, OnboardingSheet } = useParts();
  const [wizard, setWizard] = useState(false);
  const draftOnDevice = async () => {
    if (!__FEATURE_F_018__ || !account) return false;
    const draft = await data.strength.loadDraft(account.id);
    return draft.ok && draft.value !== null;
  };
  const screen = (
    <AccountScreen
      onSetup={view.status === 'given' ? () => setWizard(true) : undefined}
      identity={data.identity}
      sessionEmail={account?.email ?? ''}
      links={ACCOUNT_LINKS}
      adminHref={href(PATHS.admin)}
      designHref={href('/design/')}
      draftOnDevice={draftOnDevice}
      {...(__FEATURE_F_124__
        ? { accentSection: <AccentSection {...(account ? { accountId: account.id } : {})} /> }
        : {})}
      {...(__FEATURE_F_048__ ? { restAlert: true } : {})}
      {...(account
        ? {
            consent: {
              accountId: account.id,
              latest: 'latest' in view ? view.latest : undefined,
              onRetry: view.status === 'unknown' ? refresh : undefined,
              giveAgainHref: href(PATHS.consent),
              onChanged: set,
              ...(__FEATURE_F_109__ || __FEATURE_F_118__ || __FEATURE_F_141__
                ? {
                    withdrawnActions: DeleteFoodData ? <DeleteFoodData accountId={account.id} /> : null,
                  }
                : {}),
            },
          }
        : {})}
      onSignOut={() => signOut(() => navigate(PATHS.signIn, { replace: true }))}
    />
  );
  return (
    <>
      {screen}
      {wizard && OnboardingSheet ? (
        <Suspense fallback={null}>
          <OnboardingSheet onDone={() => setWizard(false)} />
        </Suspense>
      ) : null}
    </>
  );
}

/**
 * RT-33 SCR-057 (WP-065, AC-F001-05): the consent step. A confirmed consent opens `next` (the journal route that led
 * here) or the journal; "Nu acum" opens the account.
 */
export function ConsentRoute(): ReactElement | null {
  const { account, data } = useServices();
  const { search, navigate } = useRouter();
  const { set } = useHealthConsent();
  const raw = safeNext(new URLSearchParams(search).get('next'));
  // `next` never points back at the consent step itself.
  const next = raw?.split('?')[0] === PATHS.consent ? null : raw;
  if (!account) return null;
  return (
    <WithBack parent={PATHS.account}>
      <ConsentScreen
        identity={data.identity}
        accountId={account.id}
        onGiven={(consent) => {
          set(consent);
          navigate(next ?? PATHS.journal, { replace: true });
        }}
        onNotNow={() => navigate(PATHS.account)}
        controller={config.controller}
      />
    </WithBack>
  );
}
