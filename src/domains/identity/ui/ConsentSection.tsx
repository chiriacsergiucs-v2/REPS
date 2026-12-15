// SCR-002 health consent section (WP-065; AC-F001-07; Art. 7(3): as easy to withdraw as to give). Shows when consent
// was given or withdrawn; "Retrage acordul" asks one confirmation and withdraws (C-ID-08); after a withdrawal, "Dă din
// nou acordul" opens SCR-057. Journal data stays (D-488); the server refuses new journal writes (D-494).
import { useState, type ReactElement } from 'react';
import { formatCivilDate, t } from '../../../platform/i18n/index.ts';
import { newOperationId } from '../../../platform/commands/index.ts';
import type { AccountId } from '../../../shared/ids.ts';
import { civilDateAt, isIanaZone, type IanaZone, type Instant } from '../../../shared/time.ts';
import { Button, ConfirmDialog, ErrorState, LoadingState, useToast } from '../../../ui-kit/index.ts';
import type { IdentityData } from '../data/index.ts';
import { consentStatus, type HealthConsent } from '../model/consent.ts';

export interface ConsentSectionProps {
  identity: IdentityData;
  accountId: AccountId;
  /** The latest record; `undefined` while it loads. */
  latest: HealthConsent | null | undefined;
  giveAgainHref: string;
  onChanged(consent: HealthConsent): void;
}

/** The day in the device's zone; a zone the device does not name falls back to the pilot zone (D-490). */
function dateText(instant: Instant): string {
  const device = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const zone = isIanaZone(device) ? device : ('Europe/Bucharest' as IanaZone);
  return formatCivilDate(civilDateAt(instant, zone), 'long');
}

export function ConsentSection({
  identity,
  accountId,
  latest,
  giveAgainHref,
  onChanged,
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
    const done = await identity.withdrawHealthConsent({ operationId: newOperationId(), accountId });
    setBusy(false);
    if (!done.ok) {
      setFailed(true);
      return;
    }
    onChanged(done.value);
    toast.show({ text: t('account.consent.withdrawn.toast'), tone: 'info' });
  };

  return (
    <section className="card account__consent" aria-labelledby="account-consent-title">
      <h2 id="account-consent-title">{t('account.consent.title')}</h2>
      {status === null ? <LoadingState rows={2} /> : null}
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
      {failed ? <ErrorState /> : null}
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
