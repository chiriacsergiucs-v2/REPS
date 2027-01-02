// SCR-032 Invitation (F-020, F-002; BR-026, BR-027, D-319, D-320, D-321): who invites, the two categories off by default
// with the history scope stated under each, Accept or Decline. The preview is a signed-in request made only from this view.
// Decline sends nothing (SM-1 row 7). Accept is retried with the same operation id (T-092). The same states as
// apps/web/src/domains/consent/ui/InvitationScreen.tsx; the secret comes from memory (held.ts), never from a route.
import {
  consentData,
  invitationViewKey,
  invitationViewOf,
  inviterName,
  isFinalInvitationError,
  type InvitationView,
} from '@reps/domain-consent';
import { t } from '@reps/i18n';
import { tAuditW4 } from '@reps/i18n/audit-w4';
import { AppText, BackControl, Button, Card, HeroImage, Screen, StatusBanner, ToggleRow } from '@reps/ui-native';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { pendingKey, runWithPending } from '../../platform/journal.ts';
import { useOnline } from '../../platform/network.ts';
import { useAccount } from '../../session/session.tsx';
import { stillHeld } from '../held-answer.ts';
import { RetryBlock } from '../RetryBlock.tsx';
import { clearHeldInvitation, clearHeldSecret, clearLanding, heldFound, heldSecret, noteAccepted } from './held.ts';
import { LoadingLine } from '../ui.tsx';

export function InvitationScreen() {
  const router = useRouter();
  const online = useOnline();
  const account = useAccount();
  const secret = heldSecret();
  const found = heldFound();
  const [view, setView] = useState<InvitationView>(() =>
    found?.preview
      ? { kind: 'preview', preview: found.preview }
      : found?.error && found.error.kind !== 'already_connected'
        ? invitationViewOf(found.error)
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
      setView(result.ok ? { kind: 'preview', preview: result.value } : invitationViewOf(result.error));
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
        <BackControl label={t('action.back')} onPress={leave} />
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
      noteAccepted({ ...result.value, trainer: inviterName(view.preview) });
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
    else if (isFinalInvitationError(e.kind)) setView(invitationViewOf(e));
    else setAcceptError(t('error.generic'));
  };

  if (view.kind === 'loading' && !alreadyConnected) {
    return (
      <Screen scroll>
        <BackControl label={t('action.back')} onPress={leave} />
        <LoadingLine />
      </Screen>
    );
  }
  if (alreadyConnected && (view.kind === 'preview' || view.kind === 'loading')) {
    const name = view.kind === 'preview' ? inviterName(view.preview) : '';
    return (
      <Screen scroll>
        <BackControl label={t('action.back')} onPress={leave} />
        <AppText variant="title">{name ? t('inv.title', { trainer: name }) : t('conn.title')}</AppText>
        <AppText accessibilityRole="alert">
          {name ? t('inv.alreadyConnected', { trainer: name }) : tAuditW4('inv.alreadyConnectedNoName')}
        </AppText>
      </Screen>
    );
  }
  if (view.kind !== 'preview') {
    const textKey = invitationViewKey(view.kind);
    const text = textKey && t(textKey);
    return (
      <Screen scroll>
        <BackControl label={t('action.back')} onPress={leave} />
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
  const name = inviterName(preview);
  // While an accept is held unconfirmed its operation id goes out again on Retry, so the choices it sent stay as they were
  // (a changed payload under the same id is refused, Task 785).
  const locked = busy || held;
  return (
    <Screen scroll>
      <BackControl label={t('action.back')} onPress={leave} />
      <HeroImage art="cod-de-invitatie" variant="thumb" />
      <AppText variant="title">{t('inv.title', { trainer: name })}</AppText>
      <AppText color="muted">{t('inv.identity', { trainer: name, email: preview.trainerEmail })}</AppText>
      <AppText>{t('inv.intro', { trainer: name })}</AppText>
      <Card title={t('inv.nothingShared')}>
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
      </Card>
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
