// SCR-032 Invitation (F-020, F-002; BR-026, BR-027, D-319, D-320, D-321): who invites, the two categories unticked by
// default with the history scope stated under each (OPEN-304 provisional text), Accept or Decline. The preview is a
// signed-in request made only from this view (a link preview by a bot never reaches it, AC-F020-03). Decline sends
// nothing (SM-1 row 7). Accept is retried with the same operation id (T-092).
import { useEffect, useState, type ReactElement } from 'react';
import { t } from '@reps/i18n';
import type { AccountId, OperationId } from '@reps/shared/ids';
import { Button, Checkbox, LoadingState, ReadError } from '../../../ui-kit/index.ts';
import { newConsentOperationId, type ConsentData } from '@reps/domain-consent/data';
import type {
  AcceptedConnection,
  InvitationError,
  InvitationPreview,
  InvitationSecret,
} from '@reps/domain-consent/model';
import { RetryBlock, Title } from './parts.tsx';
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
  /** The SCR-033 href of an existing connection with this trainer, when one is listed. */
  sharingHrefFor: (trainerEmail: string) => Promise<string | null>;
}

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

export function InvitationScreen(props: InvitationScreenProps): ReactElement {
  const { data, secret, initial, sharingHrefFor } = props;
  const [view, setView] = useState<View>(() =>
    initial?.preview
      ? { kind: 'preview', preview: initial.preview }
      : initial?.error && initial.error.kind !== 'already_connected'
        ? viewOf(initial.error)
        : { kind: 'loading' },
  );
  const [attempt, setAttempt] = useState(0);
  const [workouts, setWorkouts] = useState(false);
  const [nutrition, setNutrition] = useState(false);
  const [operationId, setOperationId] = useState<OperationId | null>(null);
  const [busy, setBusy] = useState(false);
  const [acceptError, setAcceptError] = useState<string | null>(null);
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
      setView(result.ok ? { kind: 'preview', preview: result.value } : viewOf(result.error));
    });
    return () => {
      live = false;
    };
  }, [data, secret, initial, attempt]);

  const trainer = view.kind === 'preview' ? trainerOf(view.preview) : null;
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
      props.onAccepted(result.value, trainerOf(view.preview));
      return;
    }
    const e = result.error;
    if (e.kind === 'unconfirmed') {
      setAcceptError(t('state.unconfirmed'));
      return;
    }
    // A definitive answer: the next press is a new intended action. Offline sent nothing, so a held id stays.
    if (e.kind !== 'offline' || !operationId) setOperationId(null);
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
      <div className="screen consent consent--card">
        <LoadingState rows={3} />
      </div>
    );
  }
  if (alreadyConnected && (view.kind === 'preview' || view.kind === 'loading')) {
    const name = trainer ?? '';
    return (
      <div className="screen consent consent--card">
        <Title>{trainer ? t('inv.title', { trainer: name }) : t('conn.title')}</Title>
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
      <div className="screen consent consent--card">
        <Title>{t('code.title')}</Title>
        {text ? <ReadError text={text} /> : <RetryBlock onRetry={() => setAttempt((n) => n + 1)} />}
        {unusable ? enterCode : null}
      </div>
    );
  }

  const { preview } = view;
  const name = trainerOf(preview);
  return (
    <div className="screen consent consent--card">
      <Title>{t('inv.title', { trainer: name })}</Title>
      <p className="consent__identity">{t('inv.identity', { trainer: name, email: preview.trainerEmail })}</p>
      <p>{t('inv.intro', { trainer: name })}</p>
      <fieldset className="consent__choices">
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
      <div className="consent__actions">
        <Button variant="primary" busy={busy} onPress={() => void accept()}>
          {acceptError === t('state.unconfirmed') ? t('action.retry') : t('inv.accept')}
        </Button>
        <Button variant="secondary" onPress={props.onDeclined}>
          {t('inv.decline')}
        </Button>
      </div>
    </div>
  );
}
