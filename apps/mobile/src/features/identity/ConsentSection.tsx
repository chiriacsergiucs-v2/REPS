// SCR-002 health consent section (WP-065; AC-F001-07; Art. 7(3): as easy to withdraw as to give). Shows when consent was
// given or withdrawn; "Retrage acordul" asks one confirmation and withdraws (C-ID-08); after a withdrawal, "Dă din nou
// acordul" opens the consent step. Journal data stays (D-488); the server refuses new journal writes (D-494). The meal
// plans and the grocery list can then be deleted (ADR-049).
import { formatCivilDate, t } from '@reps/i18n';
import { consentStatus } from '@reps/domain-identity';
import { civilDateAt, deviceZone, type IanaZone, type Instant } from '@reps/shared/time';
import { AppText, Button, ConfirmDialog, StatusBanner, useTheme } from '@reps/ui-native';
import { useRouter } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { pendingKey, runWithPending } from '../../platform/journal.ts';
import { useHealthConsent } from '../../session/health-consent.tsx';
import { useAccount, useSession } from '../../session/session.tsx';
import { RetryBlock } from '../RetryBlock.tsx';
import { LoadingLine } from '../ui.tsx';

/** The day in the device's zone; a zone the device does not name falls back to the pilot zone (D-490). */
function dateText(instant: Instant): string {
  const zone = deviceZone('Europe/Bucharest' as IanaZone);
  return formatCivilDate(civilDateAt(instant, zone), 'long');
}

/** `afterWithdrawal` is what the route offers once consent is withdrawn: identity does not import another domain. */
export function ConsentSection({ afterWithdrawal }: { afterWithdrawal?: ReactNode } = {}) {
  const router = useRouter();
  const theme = useTheme();
  const { identity } = useSession();
  const account = useAccount();
  const { view, set, refresh } = useHealthConsent();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [done, setDone] = useState(false);
  const latest = view.status === 'loading' || view.status === 'unknown' ? null : view.latest;
  const status = view.status === 'loading' || view.status === 'unknown' ? null : consentStatus(latest);

  const withdraw = async () => {
    setConfirming(false);
    setBusy(true);
    setFailed(false);
    // The operation id is kept until a definitive answer (BR-019); the consent being withdrawn is part of the intent.
    const result = await runWithPending(
      pendingKey(account.id, 'identity_withdraw_consent'),
      { givenAt: latest?.givenAt ?? null },
      (operationId) => identity.withdrawHealthConsent({ operationId, accountId: account.id }),
    );
    setBusy(false);
    if (!result.ok) {
      setFailed(true);
      return;
    }
    set(result.value);
    setDone(true);
  };

  return (
    <View style={{ gap: theme.spacing.space2 }}>
      <AppText variant="body" accessibilityRole="header">
        {t('account.consent.title')}
      </AppText>
      {view.status === 'loading' ? <LoadingLine quiet /> : null}
      {view.status === 'unknown' ? <RetryBlock onRetry={refresh} /> : null}
      {status === 'none' ? <AppText>{t('account.consent.none')}</AppText> : null}
      {status === 'given' && latest ? (
        <>
          <AppText>{t('account.consent.given', { date: dateText(latest.givenAt) })}</AppText>
          <Button
            label={t('account.consent.withdraw')}
            variant="secondary"
            disabled={busy}
            onPress={() => setConfirming(true)}
          />
        </>
      ) : null}
      {status === 'withdrawn' && latest?.withdrawnAt ? (
        <AppText>{t('account.consent.withdrawn', { date: dateText(latest.withdrawnAt) })}</AppText>
      ) : null}
      {status === 'none' || status === 'withdrawn' ? (
        <Button label={t('consent.giveAgain')} variant="secondary" onPress={() => router.push('/consent')} />
      ) : null}
      {status === 'withdrawn' ? afterWithdrawal : null}
      {done && status === 'withdrawn' ? <StatusBanner message={t('account.consent.withdrawn.toast')} /> : null}
      {failed ? <StatusBanner tone="error" message={t('error.generic')} /> : null}
      <ConfirmDialog
        open={confirming}
        title={t('account.consent.withdrawTitle')}
        body={t('account.consent.withdrawBody')}
        confirmLabel={t('account.consent.withdraw')}
        cancelLabel={t('action.cancel')}
        tone="danger"
        onConfirm={() => void withdraw()}
        onCancel={() => setConfirming(false)}
      />
    </View>
  );
}
