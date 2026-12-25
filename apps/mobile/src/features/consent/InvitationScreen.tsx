// SCR-032 Invitation (F-020, F-002; BR-026, BR-027, D-319, D-320, D-321): who invites, the two categories off by default
// with the history scope stated under each, Accept or Decline. The preview is a signed-in request made only from this view.
// Decline sends nothing (SM-1 row 7). Accept is retried with the same operation id (T-092). The same states as
// apps/web/src/domains/consent/ui/InvitationScreen.tsx; the secret comes from memory (held.ts), never from a route.
import { consentData, type InvitationError, type InvitationPreview } from '@reps/domain-consent';
import { t } from '@reps/i18n';
import { tAuditW4 } from '@reps/i18n/audit-w4';
import { AppText, Button, Screen, StatusBanner, ToggleRow } from '@reps/ui-native';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { pendingKey, runWithPending } from '../../platform/journal.ts';
import { useOnline } from '../../platform/network.ts';
import { useAccount } from '../../session/session.tsx';
import { stillHeld } from '../held-answer.ts';
import { RetryBlock } from '../RetryBlock.tsx';
import { clearHeldInvitation, clearHeldSecret, clearLanding, heldFound, heldSecret, noteAccepted } from './held.ts';
import { LoadingLine } from '../ui.tsx';

type View =
  | { kind: 'loading' }
  | { kind: 'offline' }
  | { kind: 'failed' }
  | { kind: 'invalid' }
  | { kind: 'expired' }
  | { kind: 'own' }
  | { kind: 'tooMany' }
  | { kind: 'preview'; preview: InvitationPreview };

function viewOf(error: InvitationError | { kind: string }): View {
  switch (error.kind) {
    case 'invitation_invalid':
      return { kind: 'invalid' };
    case 'invitation_expired': // D-462: seven days after issue
      return { kind: 'expired' };
    case 'own_invitation':
      return { kind: 'own' };
    case 'rate_limited':
      return { kind: 'tooMany' };
    case 'offline':
      return { kind: 'offline' };
    default:
      return { kind: 'failed' };
  }
}

const trainerOf = (p: InvitationPreview) => p.trainerDisplayName ?? p.trainerEmail;

export function InvitationScreen() {
  const router = useRouter();
  const online = useOnline();
  const account = useAccount();
  const secret = heldSecret();
  const found = heldFound();
  const [view, setView] = useState<View>(() =>
    found?.preview
      ? { kind: 'preview', preview: found.preview }
      : found?.error && found.error.kind !== 'already_connected'
        ? viewOf(found.error)
        : { kind: 'loading' },
  );
  const [attempt, setAttempt] = useState(0);
  const [workouts, setWorkouts] = useState(false);
  const [nutrition, setNutrition] = useState(false);
  const [held, setHeld] = useState(false);
  const [busy, setBusy] = useState(false);
  const [acceptError, setAcceptError] = useState<string | null>(null);
  const alreadyConnected =
    (view.kind === 'preview' && view.preview.alreadyConnected) || found?.error?.kind === 'already_connected';

  // Cleared on leaving, not on arrival: "/" renders again while sign-in settles and would take the journal instead. After
  // this, "/" leads to the journal, so an expired or used invitation is not opened a second time.
  useEffect(() => clearLanding, []);

  useEffect(() => {
    // The code screen already read it (no second request) unless this is a retry.
    if (secret === null || (attempt === 0 && found !== null)) return;
    let live = true;
    void consentData.previewInvitation(secret).then((result) => {
      if (!live) return;
      setView(result.ok ? { kind: 'preview', preview: result.value } : viewOf(result.error));
    });
    return () => {
      live = false;
    };
  }, [secret, found, attempt]);

  const leave = () => {
    clearHeldInvitation();
    router.replace('/connections');
  };

  if (secret === null) {
    // Nothing to open: the secret is held only from the code screen.
    return (
      <Screen scroll>
        <Button label={t('action.back')} variant="secondary" onPress={leave} />
        <AppText variant="title">{t('code.title')}</AppText>
        <Button label={t('conn.haveCode')} onPress={() => router.replace('/invitation-code')} />
      </Screen>
    );
  }

  const accept = async () => {
    if (busy || view.kind !== 'preview') return;
    setAcceptError(null);
    if (!online) {
      setAcceptError(t('error.offlineWrite'));
      return;
    }
    setBusy(true);
    const input = { secret, share: { workouts, nutrition } };
    const result = await runWithPending(pendingKey(account.id, 'consent_accept_invitation'), input, (operationId) =>
      consentData.acceptInvitation(input, { operationId, accountId: account.id }),
    );
    setBusy(false);
    setHeld((before) => stillHeld(result, before));
    if (result.ok) {
      clearHeldSecret();
      noteAccepted({ ...result.value, trainer: trainerOf(view.preview) });
      router.replace('/connections');
      return;
    }
    const e = result.error;
    if (e.kind === 'unconfirmed') {
      setAcceptError(t('state.unconfirmed'));
      return;
    }
    if (e.kind === 'offline') setAcceptError(t('error.offlineWrite'));
    else if (e.kind === 'already_connected') setView({ ...view, preview: { ...view.preview, alreadyConnected: true } });
    else if (
      e.kind === 'invitation_invalid' ||
      e.kind === 'invitation_expired' ||
      e.kind === 'own_invitation' ||
      e.kind === 'rate_limited'
    )
      setView(viewOf(e));
    else setAcceptError(t('error.generic'));
  };

  if (view.kind === 'loading' && !alreadyConnected) {
    return (
      <Screen scroll>
        <Button label={t('action.back')} variant="secondary" onPress={leave} />
        <LoadingLine />
      </Screen>
    );
  }
  if (alreadyConnected && (view.kind === 'preview' || view.kind === 'loading')) {
    const name = view.kind === 'preview' ? trainerOf(view.preview) : '';
    return (
      <Screen scroll>
        <Button label={t('action.back')} variant="secondary" onPress={leave} />
        <AppText variant="title">{name ? t('inv.title', { trainer: name }) : t('conn.title')}</AppText>
        <AppText accessibilityRole="alert">
          {name ? t('inv.alreadyConnected', { trainer: name }) : tAuditW4('inv.alreadyConnectedNoName')}
        </AppText>
      </Screen>
    );
  }
  if (view.kind !== 'preview') {
    const text =
      view.kind === 'invalid'
        ? t('inv.noLongerValid')
        : view.kind === 'expired'
          ? t('inv.expired')
          : view.kind === 'own'
            ? t('inv.own')
            : view.kind === 'tooMany'
              ? t('auth.tooMany')
              : view.kind === 'offline'
                ? t('inv.offline')
                : null;
    return (
      <Screen scroll>
        <Button label={t('action.back')} variant="secondary" onPress={leave} />
        <AppText variant="title">{t('code.title')}</AppText>
        {text ? (
          <AppText accessibilityRole="alert">{text}</AppText>
        ) : (
          <RetryBlock onRetry={() => setAttempt((n) => n + 1)} />
        )}
      </Screen>
    );
  }

  const { preview } = view;
  const name = trainerOf(preview);
  // While an accept is held unconfirmed its operation id goes out again on Retry, so the choices it sent stay as they were
  // (a changed payload under the same id is refused, Task 785).
  const locked = busy || held;
  return (
    <Screen scroll>
      <Button label={t('action.back')} variant="secondary" onPress={leave} />
      <AppText variant="title">{t('inv.title', { trainer: name })}</AppText>
      <AppText color="muted">{t('inv.identity', { trainer: name, email: preview.trainerEmail })}</AppText>
      <AppText>{t('inv.intro', { trainer: name })}</AppText>
      <AppText accessibilityRole="header">{t('inv.nothingShared')}</AppText>
      <ToggleRow
        label={t('inv.shareWorkouts')}
        hint={t('inv.scope', { trainer: name })}
        value={workouts}
        onValueChange={setWorkouts}
        disabled={locked}
      />
      <ToggleRow
        label={t('inv.shareFood')}
        hint={t('inv.scope', { trainer: name })}
        value={nutrition}
        onValueChange={setNutrition}
        disabled={locked}
      />
      {acceptError ? <StatusBanner tone="error" message={acceptError} /> : null}
      <Button
        label={acceptError === t('state.unconfirmed') ? t('action.retry') : t('inv.accept')}
        disabled={busy}
        onPress={() => void accept()}
      />
      <Button label={t('inv.decline')} variant="secondary" onPress={leave} />
    </Screen>
  );
}
