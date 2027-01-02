// SCR-057 Health consent (screens.md; F-001 Accounts and sign-in; WP-065, ADR-028, D-487, D-494): the consent step
// before the first journal use. "Sunt de acord" gives consent to the text version shown (C-ID-07) and only a confirmed
// answer opens the journal (online-first, ADR-010); "Nu acum" opens the account, from where the person can sign out.
// The server refuses journal writes without consent whatever this screen shows (F-003).
import { useEffect, useState, type ReactElement } from 'react';
import { t, type MessageKey } from '@reps/i18n';
import { newOperationId } from '@reps/backend';
import { CONTROLLER_PLACEHOLDER, type ControllerResult } from '../../../platform/controller.ts';
import type { AccountId, OperationId } from '@reps/shared/ids';
import { Button } from '../../../ui-kit/index.ts';
import type { IdentityData } from '@reps/domain-identity/data';
import type { HealthConsent } from '@reps/domain-identity/model';
import './identity.css';

export interface ConsentScreenProps {
  identity: IdentityData;
  accountId: AccountId;
  /** Called with the server's record after a confirmed answer. */
  onGiven(consent: HealthConsent): void;
  /** "Nu acum": leaves the step without giving consent. */
  onNotNow(): void;
  /** The data controller from release settings (WP-083, ADR-027). */
  controller: ControllerResult;
}

const TEXT: ReadonlyArray<MessageKey> = ['consent.intro', 'consent.purpose', 'consent.retention', 'consent.withdraw'];

/** The controller line: the approved placeholder wording until the release settings name the firm (D-491, D-502). */
export function controllerLine(controller: ControllerResult): string {
  if (controller.ok && !controller.value.placeholders.includes('name')) {
    return t('consent.controllerNamed', { name: controller.value.name });
  }
  return t('consent.controller', { name: CONTROLLER_PLACEHOLDER.name });
}

export function ConsentScreen({
  identity,
  accountId,
  onGiven,
  onNotNow,
  controller,
}: ConsentScreenProps): ReactElement {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<MessageKey | null>(null);
  // One operation id per intended action (BR-019): a retry after an unconfirmed answer sends the same id.
  const [operationId, setOperationId] = useState<OperationId>(newOperationId);

  useEffect(() => {
    document.title = `${t('consent.title')} · ${t('shell.wordmark')}`;
  }, []);

  const agree = async () => {
    setBusy(true);
    setError(null);
    const given = await identity.giveHealthConsent({ operationId, accountId });
    setBusy(false);
    if (given.ok) {
      onGiven(given.value);
      return;
    }
    const kind = given.error.kind;
    if (kind === 'offline') setError('consent.offline');
    else if (kind === 'unconfirmed') setError('state.unconfirmed');
    else if (kind === 'invalid' && 'field' in given.error && given.error.field === 'textVersion') {
      setError('consent.stale');
    } else setError('error.generic');
    // A definitive refusal ends this action; an unconfirmed one keeps the id for the retry.
    if (kind !== 'unconfirmed' && kind !== 'offline') setOperationId(newOperationId());
  };

  return (
    <div className="screen consent-step">
      <h1 tabIndex={-1} className="screen__title">
        {t('consent.title')}
      </h1>
      <section className="card consent-step__body">
        {TEXT.map((key) => (
          <p key={key}>{t(key)}</p>
        ))}
        <p>{controllerLine(controller)}</p>
      </section>
      {error ? <p role="alert">{t(error)}</p> : null}
      <div className="consent-step__actions">
        <Button variant="primary" busy={busy} onPress={() => void agree()}>
          {t('consent.agree')}
        </Button>
        <Button variant="text" onPress={onNotNow}>
          {t('consent.notNow')}
        </Button>
      </div>
    </div>
  );
}
