// SCR-032 Invitation (F-020, F-002; BR-026, BR-027, D-319, D-320, D-321): who invites, the two categories unticked by
// default with the history scope stated under each (OPEN-304 provisional text), Accept or Decline. The preview is a
// signed-in request made only from this view (a link preview by a bot never reaches it, AC-F020-03). Decline sends
// nothing (SM-1 row 7). Accept is retried with the same operation id (T-092).
import { useEffect, useState, type ReactElement } from 'react';
import { t } from '@reps/i18n';
import type { AccountId, OperationId } from '@reps/shared/ids';
import { Button, Checkbox, HeroImage, LoadingState, ReadError, ScreenTitle } from '../../../ui-kit/index.ts';
import { newConsentOperationId, type ConsentData } from '@reps/domain-consent/data';
import {
  invitationViewKey,
  invitationViewOf,
  inviterName,
  isFinalInvitationError,
  type AcceptedConnection,
  type InvitationError,
  type InvitationPreview,
  type InvitationSecret,
  type InvitationView,
} from '@reps/domain-consent/model';
import { RetryBlock } from './parts.tsx';
import './consent.css';

export interface InvitationScreenProps {
  data: ConsentData;
  accountId: AccountId;
  secret: InvitationSecret;
  /** Already read by SCR-031 (no second request). */
  initial?: { preview: InvitationPreview | null; error: InvitationError | null };
  onAccepted: (accepted: AcceptedConnection, trainer: string) => void;
  onDeclined: () => void;
  /** The server answered that this invitation cannot be used: the held secret is to be dropped. */
  onUnusable?: () => void;
  /** Leave an unusable invitation and type another code (SCR-031). */
  onEnterCode?: () => void;
  /** SCR-030, where an accept that may have landed shows. */
  connectionsHref: string;
  /** The SCR-033 href of an existing connection with this trainer, when one is listed. */
  sharingHrefFor: (trainerEmail: string) => Promise<string | null>;
}

export function InvitationScreen(props: InvitationScreenProps): ReactElement {
  const { data, secret, initial, sharingHrefFor } = props;
  const [view, setView] = useState<InvitationView>(() =>
    initial?.preview
      ? { kind: 'preview', preview: initial.preview }
      : initial?.error && initial.error.kind !== 'already_connected'
        ? invitationViewOf(initial.error)
        : { kind: 'loading' },
  );
  const [attempt, setAttempt] = useState(0);
  const [workouts, setWorkouts] = useState(false);
  const [nutrition, setNutrition] = useState(false);
  const [operationId, setOperationId] = useState<OperationId | null>(null);
  const [busy, setBusy] = useState(false);
  const [acceptError, setAcceptError] = useState<string | null>(null);
  // An accept with no answer may have connected already: "Refuz" would then claim what is not true.
  const [maybeAccepted, setMaybeAccepted] = useState(false);
  const [connectedHref, setConnectedHref] = useState<string | null>(null);
  const alreadyConnected =
    (view.kind === 'preview' && view.preview.alreadyConnected) || initial?.error?.kind === 'already_connected';

  useEffect(() => {
    if (initial?.preview && attempt === 0) return;
    // An already_connected answer carries no trainer name: read the preview for it (Task 776).
    if (initial?.error && initial.error.kind !== 'already_connected' && attempt === 0) return;
    let live = true;
    void data.previewInvitation(secret).then((result) => {
      if (!live) return;
      setView(result.ok ? { kind: 'preview', preview: result.value } : invitationViewOf(result.error));
    });
    return () => {
      live = false;
    };
  }, [data, secret, initial, attempt]);

  const trainer = view.kind === 'preview' ? inviterName(view.preview) : null;
  const trainerEmail = view.kind === 'preview' ? view.preview.trainerEmail : null;
  useEffect(() => {
    if (!alreadyConnected || !trainerEmail) return;
    let live = true;
    void sharingHrefFor(trainerEmail).then((found) => {
      if (live) setConnectedHref(found);
    });
    return () => {
      live = false;
    };
  }, [alreadyConnected, trainerEmail, sharingHrefFor]);

  const unusable = alreadyConnected || view.kind === 'invalid' || view.kind === 'expired' || view.kind === 'own';
  const { onUnusable } = props;
  useEffect(() => {
    if (unusable) onUnusable?.();
  }, [unusable, onUnusable]);
  const enterCode = props.onEnterCode ? (
    <Button variant="secondary" onPress={props.onEnterCode}>
      {t('inv.enterCode')}
    </Button>
  ) : null;

  // A share changed after an unconfirmed accept is a new intended action: it gets a new operation id, so a retry never
  // resends the held id with a different payload (operation_conflict) while the first answer may have landed.
  const changeShare = (set: (v: boolean) => void, v: boolean) => {
    if (busy) return;
    set(v);
    setOperationId(null);
  };

  const accept = async () => {
    if (busy || view.kind !== 'preview') return;
    setAcceptError(null);
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setAcceptError(t('error.offlineWrite'));
      return;
    }
    const id = operationId ?? newConsentOperationId();
    setOperationId(id);
    setBusy(true);
    const result = await data.acceptInvitation(
      { secret, share: { workouts, nutrition } },
      { operationId: id, accountId: props.accountId },
    );
    setBusy(false);
    if (result.ok) {
      props.onAccepted(result.value, inviterName(view.preview));
      return;
    }
    const e = result.error;
    if (e.kind === 'unconfirmed') {
      setMaybeAccepted(true);
      setAcceptError(t('state.unconfirmed'));
      return;
    }
    // A definitive answer: the next press is a new intended action. Offline sent nothing, so a held id stays.
    if (e.kind !== 'offline') setMaybeAccepted(false);
    if (e.kind !== 'offline' || !operationId) setOperationId(null);
    if (e.kind === 'offline') setAcceptError(t('error.offlineWrite'));
    else if (e.kind === 'already_connected') setView({ ...view, preview: { ...view.preview, alreadyConnected: true } });
    else if (isFinalInvitationError(e.kind)) setView(invitationViewOf(e));
    else setAcceptError(t('error.generic'));
  };

  if (view.kind === 'loading' && !alreadyConnected) {
    return (
      <div className="screen consent consent--card">
        <LoadingState rows={3} />
      </div>
    );
  }
  if (alreadyConnected && (view.kind === 'preview' || view.kind === 'loading')) {
    const name = trainer ?? '';
    return (
      <div className="screen consent consent--card">
        <ScreenTitle>{trainer ? t('inv.title', { trainer: name }) : t('conn.title')}</ScreenTitle>
        <p role="alert">{t('inv.alreadyConnected', { trainer: name })}</p>
        {connectedHref ? (
          <a className="link" href={connectedHref}>
            {t('sharing.title', { trainer: name })}
          </a>
        ) : null}
        {enterCode}
      </div>
    );
  }
  if (view.kind !== 'preview') {
    const textKey = invitationViewKey(view.kind);
    const text = textKey && t(textKey);
    return (
      <div className="screen consent consent--card">
        <ScreenTitle>{t('code.title')}</ScreenTitle>
        {text ? <ReadError text={text} /> : <RetryBlock onRetry={() => setAttempt((n) => n + 1)} />}
        {unusable ? enterCode : null}
      </div>
    );
  }

  const { preview } = view;
  const name = inviterName(preview);
  return (
    <div className="screen consent consent--card">
      <div className="screen-header screen-header--stacked">
        <HeroImage art="cod-de-invitatie" variant="thumb" />
        <div className="screen-header__text">
          <ScreenTitle>{t('inv.title', { trainer: name })}</ScreenTitle>
          <p className="consent__identity">{t('inv.identity', { trainer: name, email: preview.trainerEmail })}</p>
          <p>{t('inv.intro', { trainer: name })}</p>
        </div>
      </div>
      <fieldset className="card consent__choices">
        <legend>{t('inv.nothingShared')}</legend>
        <Checkbox
          label={t('inv.shareWorkouts')}
          checked={workouts}
          onChange={(v) => changeShare(setWorkouts, v)}
          hint={t('inv.scope', { trainer: name })}
        />
        <Checkbox
          label={t('inv.shareFood')}
          checked={nutrition}
          onChange={(v) => changeShare(setNutrition, v)}
          hint={t('inv.scope', { trainer: name })}
        />
      </fieldset>
      {acceptError ? (
        <p role="alert" className="consent__alert">
          {acceptError}
        </p>
      ) : null}
      <div className="consent__actions consent__actions--stacked">
        <Button variant="primary" busy={busy} onPress={() => void accept()}>
          {acceptError === t('state.unconfirmed') ? t('action.retry') : t('inv.accept')}
        </Button>
        {maybeAccepted ? (
          <a className="link" href={props.connectionsHref}>
            {t('conn.title')}
          </a>
        ) : (
          <Button variant="secondary" onPress={props.onDeclined}>
            {t('inv.decline')}
          </Button>
        )}
      </div>
    </div>
  );
}
