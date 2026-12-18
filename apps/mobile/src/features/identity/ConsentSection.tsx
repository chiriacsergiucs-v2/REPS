// SCR-002 health consent section (WP-065; AC-F001-07; Art. 7(3): as easy to withdraw as to give). Shows when consent was
// given or withdrawn; "Retrage acordul" asks one confirmation and withdraws (C-ID-08); after a withdrawal, "Dă din nou
// acordul" opens the consent step. Journal data stays (D-488); the server refuses new journal writes (D-494).
import { formatCivilDate, t } from '@reps/i18n';
import { consentStatus } from '@reps/domain-identity';
import type { OperationId } from '@reps/shared/ids';
import { civilDateAt, isIanaZone, type IanaZone, type Instant } from '@reps/shared/time';
import { AppText, Button, ConfirmDialog, StatusBanner, useTheme } from '@reps/ui-native';
import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { View } from 'react-native';
import { newOperationId } from '../../platform/commands.ts';
import { useHealthConsent } from '../../session/health-consent.tsx';
import { useAccount, useSession } from '../../session/session.tsx';

/** The day in the device's zone; a zone the device does not name falls back to the pilot zone (D-490). */
function dateText(instant: Instant): string {
  const device = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const zone = isIanaZone(device) ? device : ('Europe/Bucharest' as IanaZone);
  return formatCivilDate(civilDateAt(instant, zone), 'long');
}

export function ConsentSection() {
  const router = useRouter();
  const theme = useTheme();
  const { identity } = useSession();
  const account = useAccount();
  const { view, set } = useHealthConsent();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [done, setDone] = useState(false);
  // One operation id for the pending withdrawal (BR-019): a retry after an unconfirmed answer sends the same id; it is
  // dropped only after a definitive answer.
  const withdrawId = useRef<OperationId | null>(null);
  const latest = view.status === 'loading' || view.status === 'unknown' ? null : view.latest;
  const status = view.status === 'loading' || view.status === 'unknown' ? null : consentStatus(latest);

  const withdraw = async () => {
    setConfirming(false);
    setBusy(true);
    setFailed(false);
    const operationId = withdrawId.current ?? newOperationId();
    withdrawId.current = operationId;
    const result = await identity.withdrawHealthConsent({ operationId, accountId: account.id });
    setBusy(false);
    if (result.ok || (result.error.kind !== 'unconfirmed' && result.error.kind !== 'offline'))
      withdrawId.current = null;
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
      {view.status === 'loading' ? <AppText color="muted">{t('state.loading')}</AppText> : null}
      {view.status === 'unknown' ? <AppText accessibilityRole="alert">{t('error.generic')}</AppText> : null}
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
      {done ? <StatusBanner message={t('account.consent.withdrawn.toast')} /> : null}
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
