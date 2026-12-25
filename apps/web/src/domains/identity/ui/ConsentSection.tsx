// SCR-002 health consent section (WP-065; AC-F001-07; Art. 7(3): as easy to withdraw as to give). Shows when consent
// was given or withdrawn; "Retrage acordul" asks one confirmation and withdraws (C-ID-08); after a withdrawal, "Dă din
// nou acordul" opens SCR-057. Journal data stays (D-488); the server refuses new journal writes (D-494). The app adds
// the deletions of what the withdrawal hides but cannot be corrected or exported there (ADR-049).
import { useState, type ReactElement, type ReactNode } from 'react';
import { formatCivilDate, t } from '@reps/i18n';
import { pendingKey, runWithPending } from '@reps/backend';
import type { AccountId } from '@reps/shared/ids';
import { civilDateAt, deviceZone, type IanaZone, type Instant } from '@reps/shared/time';
import { Button, ConfirmDialog, useToast } from '../../../ui-kit/index.ts';
import type { IdentityData } from '@reps/domain-identity/data';
import { consentStatus, type HealthConsent } from '@reps/domain-identity/model';
import './identity.css';

export interface ConsentSectionProps {
  identity: IdentityData;
  accountId: AccountId;
  /** The latest record; `undefined` while it loads. */
  latest: HealthConsent | null | undefined;
  /** Set when the read failed: the section says so and offers to read again. */
  onRetry?: (() => void) | undefined;
  giveAgainHref: string;
  onChanged(consent: HealthConsent): void;
  /** Shown only while the consent is withdrawn. */
  withdrawnActions?: ReactNode;
}

/** The day in the device's zone; a zone the device does not name falls back to the pilot zone (D-490). */
function dateText(instant: Instant): string {
  const zone = deviceZone('Europe/Bucharest' as IanaZone);
  return formatCivilDate(civilDateAt(instant, zone), 'long');
}

export function ConsentSection({
  identity,
  accountId,
  latest,
  onRetry,
  giveAgainHref,
  onChanged,
  withdrawnActions,
}: ConsentSectionProps): ReactElement {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const toast = useToast();
  const status = latest === undefined ? null : consentStatus(latest);

  const withdraw = async () => {
    setConfirming(false);
    setBusy(true);
    setFailed(false);
    // The operation id is kept until a definitive answer (BR-019); the consent being withdrawn is part of the intent.
    const done = await runWithPending(
      pendingKey(accountId, 'identity_withdraw_consent'),
      { givenAt: latest?.givenAt ?? null },
      (operationId) => identity.withdrawHealthConsent({ operationId, accountId }),
    );
    setBusy(false);
    if (!done.ok) {
      setFailed(true);
      return;
    }
    onChanged(done.value);
    toast.show({ text: t('account.consent.withdrawn.toast'), tone: 'info' });
  };

  return (
    <section className="account__consent" aria-labelledby="account-consent-title">
      <h2 id="account-consent-title">{t('account.consent.title')}</h2>
      {status === null && !onRetry ? <p>{t('state.loading')}</p> : null}
      {status === null && onRetry ? (
        <>
          <p role="alert">{t('account.consent.loadFailed')}</p>
          <Button variant="secondary" onPress={onRetry}>
            {t('action.retry')}
          </Button>
        </>
      ) : null}
      {status === 'none' ? <p>{t('account.consent.none')}</p> : null}
      {status === 'given' && latest ? (
        <>
          <p>{t('account.consent.given', { date: dateText(latest.givenAt) })}</p>
          <Button variant="secondary" busy={busy} onPress={() => setConfirming(true)}>
            {t('account.consent.withdraw')}
          </Button>
        </>
      ) : null}
      {status === 'withdrawn' && latest?.withdrawnAt ? (
        <p>{t('account.consent.withdrawn', { date: dateText(latest.withdrawnAt) })}</p>
      ) : null}
      {status === 'none' || status === 'withdrawn' ? (
        <a className="link" href={giveAgainHref}>
          {t('consent.giveAgain')}
        </a>
      ) : null}
      {status === 'withdrawn' ? withdrawnActions : null}
      {failed ? <p role="alert">{t('error.generic')}</p> : null}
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
    </section>
  );
}
